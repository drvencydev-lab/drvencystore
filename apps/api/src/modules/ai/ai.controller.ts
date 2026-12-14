import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';

const STOP_WORDS = new Set([
  'the', 'for', 'and', 'with', 'what', 'which', 'best', 'good', 'have', 'does',
  'how', 'much', 'can', 'you', 'give', 'tell', 'about', 'need', 'want', 'show',
  'please', 'from', 'are', 'is', 'my', 'pet', 'food', 'buy', 'online', 'price',
]);

@ApiTags('AI Shopping Assistant (RAG)')
@Controller('api/v1/ai')
export class AiController {
  constructor(private readonly db: DatabaseService) {}

  @Get('rag-status')
  async ragStatus() {
    const [prods, blogs, faqs, zones, coupons] = await Promise.all([
      this.db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM products WHERE status = 'active'`),
      this.db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM blogs`),
      this.db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM faqs WHERE is_active = TRUE`),
      this.db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM delivery_zones WHERE is_active = TRUE`),
      this.db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM coupons WHERE is_active = TRUE`),
    ]);
    return {
      ragReady: true,
      llmSynthesisEnabled: Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY),
      indexedSources: {
        products: Number(prods.rows[0]?.count || 0),
        blogs: Number(blogs.rows[0]?.count || 0),
        faqs: Number(faqs.rows[0]?.count || 0),
        deliveryZones: Number(zones.rows[0]?.count || 0),
        activeCoupons: Number(coupons.rows[0]?.count || 0),
      },
    };
  }

  @Post('chat')
  async chat(@Body() body: { message: string; petType?: string }) {
    const q = (body?.message || '').trim();
    const lower = q.toLowerCase();

    // 1. Strict Veterinary & Medical Safety Guardrail
    const medicalKeywords = [
      'diagnose', 'diagnosis', 'dosage', 'dose', 'prescription', 'antibiotic',
      'vomiting', 'diarrhea', 'bleeding', 'seizure', 'fever', 'infection', 'sick', 'parvo', 'medicine for',
    ];
    if (medicalKeywords.some((k) => lower.includes(k))) {
      return {
        reply:
          "I can help with product discovery, nutrition details, comparisons, and order support, but I cannot provide medical diagnoses or prescribe treatments. Please consult a qualified veterinarian at Dr. Venky's Animal Hospital or reach our team on WhatsApp (+91 73860 90707).",
        medicalGuardrailTriggered: true,
        ragSources: [],
        whatsappUrl: 'https://wa.me/917386090707?text=Hello%20Dr.%20Venky%27s%20team%2C%20I%20would%20like%20to%20consult%20a%20veterinarian.',
        hospitalAppointmentUrl: 'https://drvenkysanimalhospital.com/',
        products: [],
      };
    }

    // 2. Tokenize & detect pet type + intent
    const tokens = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

    const inferredPet =
      body.petType ||
      (lower.includes('cat') || lower.includes('kitten') || lower.includes('whiskas') || lower.includes('sheba')
        ? 'cat'
        : lower.includes('bird') || lower.includes('budgie') || lower.includes('cockatiel')
        ? 'bird'
        : lower.includes('dog') || lower.includes('puppy') || lower.includes('labrador')
        ? 'dog'
        : null);

    // 3. Multi-source RAG retrieval from live PostgreSQL
    const [allProdsRes, blogsRes, faqsRes, settingsRes, couponsRes] = await Promise.all([
      this.db.query(
        `SELECT p.id, p.sku, p.name, p.slug, p.pet_type, p.short_description, p.ingredients,
                p.nutritional_info, p.feeding_guide, p.selling_price, p.sale_price, p.images,
                p.is_vet_recommended, p.is_best_seller, b.name AS brand_name, c.name AS category_name,
                (SELECT v.id FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE ORDER BY v.is_default DESC LIMIT 1) AS default_variant_id,
                (SELECT v.variant_name FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE ORDER BY v.is_default DESC LIMIT 1) AS default_variant_name
         FROM products p
         LEFT JOIN brands b ON b.id = p.brand_id
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.status = 'active'`,
      ),
      this.db.query(`SELECT id, slug, title, excerpt, content_markdown, pet_type FROM blogs`),
      this.db.query(`SELECT id, category, question, answer FROM faqs WHERE is_active = TRUE`),
      this.db.query(`SELECT store_name, phone, address_line1, city, pincode, free_shipping_threshold, flat_shipping_fee FROM store_settings LIMIT 1`),
      this.db.query(`SELECT code, title, min_order_amount FROM coupons WHERE is_active = TRUE`),
    ]);

    const scoreText = (text: string) => {
      const t = text.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (t.includes(tok)) score += 3;
      }
      return score;
    };

    const scoredProducts = allProdsRes.rows
      .map((p) => {
        const corpus = `${p.name} ${p.brand_name || ''} ${p.category_name || ''} ${p.short_description || ''} ${p.ingredients || ''} ${p.pet_type}`;
        let score = scoreText(corpus);
        if (inferredPet && p.pet_type === inferredPet) score += 2;
        if (p.is_vet_recommended) score += 0.5;
        if (p.is_best_seller) score += 0.3;
        return { ...p, _score: score };
      })
      .sort((a, b) => b._score - a._score);

    const topProducts = (scoredProducts[0]?._score > 0
      ? scoredProducts.filter((p) => p._score > 0).slice(0, 4)
      : scoredProducts.slice(0, 4));

    const scoredBlogs = blogsRes.rows
      .map((b) => ({ ...b, _score: scoreText(`${b.title} ${b.excerpt} ${b.content_markdown} ${b.pet_type}`) }))
      .filter((b) => b._score > 0)
      .sort((a, b) => b._score - a._score)
      .slice(0, 2);

    const scoredFaqs = faqsRes.rows
      .map((f) => ({ ...f, _score: scoreText(`${f.category} ${f.question} ${f.answer}`) }))
      .filter((f) => f._score > 0)
      .sort((a, b) => b._score - a._score)
      .slice(0, 2);

    const store = settingsRes.rows[0];
    const activeCoupons = couponsRes.rows;

    // 4. Grounded Response Synthesis (Optional OpenAI/Gemini or Deterministic Grounded RAG)
    const ragSources: Array<{ type: string; title: string; href: string }> = [
      ...topProducts.map((p) => ({ type: 'Product', title: p.name, href: `/product/${p.slug}` })),
      ...scoredBlogs.map((b) => ({ type: 'Vet Guide', title: b.title, href: `/blogs/${b.slug}` })),
    ];

    let reply = '';
    if (lower.includes('coupon') || lower.includes('discount') || lower.includes('offer') || lower.includes('code')) {
      const list = activeCoupons.map((c) => `${c.code} (${c.title}, min ₹${c.min_order_amount})`).join('; ');
      reply = activeCoupons.length
        ? `Active offers at Dr. Venky's Pet Store: ${list}. Apply any code at checkout!`
        : 'Check our /offers page for the latest discounts.';
    } else if (lower.includes('compare') && topProducts.length >= 2) {
      const [p1, p2] = topProducts;
      const n1 = p1.nutritional_info || {};
      const n2 = p2.nutritional_info || {};
      reply = `Comparison:\n1) ${p1.name} (${p1.brand_name}) — ₹${p1.sale_price ?? p1.selling_price}${n1['Crude Protein'] ? `, Protein: ${n1['Crude Protein']}` : ''}.\n2) ${p2.name} (${p2.brand_name}) — ₹${p2.sale_price ?? p2.selling_price}${n2['Crude Protein'] ? `, Protein: ${n2['Crude Protein']}` : ''}.`;
    } else if ((lower.includes('ingredient') || lower.includes('nutrition') || lower.includes('protein')) && topProducts[0]) {
      const p = topProducts[0];
      const nut = Object.entries(p.nutritional_info || {}).map(([k, v]) => `${k}: ${v}`).join(', ');
      reply = `${p.name} — Ingredients: ${p.ingredients || 'See pack details.'}${nut ? ` | Nutrition: ${nut}.` : ''}`;
    } else if (lower.includes('ship') || lower.includes('deliver') || lower.includes('pincode') || lower.includes('pickup')) {
      reply = `Free Pan-India shipping on orders ₹${store?.free_shipping_threshold ?? 999}+ (₹${store?.flat_shipping_fee ?? 49} flat below). Orders before 2:00 PM IST in eligible Hyderabad pincodes qualify for same-day dispatch or free store pickup at ${store?.address_line1 || 'Sun City, Hydershakote'}.`;
    } else if (scoredFaqs[0] && scoredFaqs[0]._score >= 3) {
      reply = scoredFaqs[0].answer;
    } else if (scoredBlogs[0] && tokens.some((t) => ['guide', 'choose', 'how', 'tips'].includes(t))) {
      reply = `From our Vet-Reviewed Guide "${scoredBlogs[0].title}": ${scoredBlogs[0].excerpt}`;
    } else {
      reply = `Found ${topProducts.length} grounded matches from Dr. Venky's Pet Store catalog${scoredBlogs[0] ? ` and guide "${scoredBlogs[0].title}"` : ''}. Tap any item below to view full nutrition, pack sizes, and live Hyderabad stock.`;
    }

    // Optional external LLM synthesis if GEMINI_API_KEY is set
    if (process.env.GEMINI_API_KEY && !lower.includes('coupon')) {
      try {
        const contextBlock = JSON.stringify({
          products: topProducts.map((p) => ({ name: p.name, brand: p.brand_name, price: p.sale_price ?? p.selling_price, nutrition: p.nutritional_info, ingredients: p.ingredients })),
          faqs: scoredFaqs.map((f) => ({ q: f.question, a: f.answer })),
          blogs: scoredBlogs.map((b) => ({ title: b.title, excerpt: b.excerpt })),
        });
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `You are Dr. Venky's Pet Store Shopping Assistant. Answer concisely using ONLY this verified store context. Never diagnose medical conditions or invent prices.\nContext: ${contextBlock}\nUser: ${q}`,
                }],
              }],
            }),
          },
        );
        if (gRes.ok) {
          const gData = await gRes.json();
          const llmText = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (llmText) reply = llmText;
        }
      } catch {}
    }

    return {
      reply,
      salesNudge: activeCoupons[0]
        ? `Tip: Use code ${activeCoupons[0].code} (${activeCoupons[0].title}) at checkout, plus free shipping on orders ₹${store?.free_shipping_threshold ?? 999}+!`
        : `Free Pan-India shipping on orders ₹${store?.free_shipping_threshold ?? 999}+!`,
      medicalGuardrailTriggered: false,
      ragSources,
      whatsappUrl: `https://wa.me/917386090707?text=${encodeURIComponent(`Hi Dr. Venky's Pet Store, I need help with: ${q}`)}`,
      products: topProducts,
    };
  }
}
