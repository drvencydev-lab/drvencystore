import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://drvenkyspetstore.com';
  const routes = [
    '', '/shop', '/dogs', '/cats', '/birds', '/dog-food', '/cat-food', '/bird-food',
    '/treats', '/veterinary-diets', '/grooming', '/healthcare', '/accessories',
    '/toys', '/beds', '/collars-and-leashes', '/brands', '/offers',
    '/about-us', '/contact-us', '/blogs', '/faqs', '/shipping-policy',
    '/returns-and-refunds', '/privacy-policy', '/terms-and-conditions',
  ];
  return routes.map((r) => ({
    url: `${base}${r}`,
    lastModified: new Date(),
    changeFrequency: r === '' || r === '/shop' ? 'daily' : 'weekly',
    priority: r === '' ? 1.0 : 0.8,
  }));
}
