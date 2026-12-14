import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/pos', '/admin', '/checkout', '/account'],
      },
    ],
    sitemap: 'https://drvenkyspetstore.com/sitemap.xml',
  };
}
