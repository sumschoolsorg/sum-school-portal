import React from 'react';
import { defaultSchoolSettings, defaultWebsiteSettings } from '@/lib/defaultData';
import type { SchoolSettings, WebsiteSettings } from '@/types';

const SITE_ORIGIN = 'https://www.sumschools.org';

function resolveAbsoluteUrl(urlOrPath: string | undefined, fallback: string): string {
  const val = urlOrPath?.trim();
  if (!val) return fallback;
  if (/^https?:\/\//i.test(val)) return val;
  return `${SITE_ORIGIN}${val.startsWith('/') ? '' : '/'}${val}`;
}

/**
 * School and LocalBusiness Schema.org JSON-LD
 * Backed by live Firebase schoolSettings & websiteSettings when available.
 */
export function SchoolJsonLd({
  school = defaultSchoolSettings,
  website = defaultWebsiteSettings,
}: {
  school?: SchoolSettings;
  website?: WebsiteSettings;
} = {}) {
  const sameAsLinks = [
    school.socialMedia?.facebook,
    school.socialMedia?.instagram,
    school.socialMedia?.twitter,
    school.socialMedia?.youtube,
  ]
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => /^https?:\/\//i.test(u));

  const schoolImages = Array.from(
    new Set([
      resolveAbsoluteUrl(website.ogImageUrl, `${SITE_ORIGIN}/images/og-image.jpg`),
      resolveAbsoluteUrl(school.heroImageUrl, `${SITE_ORIGIN}/images/hero-campus.jpg`),
      resolveAbsoluteUrl(school.logoUrl, `${SITE_ORIGIN}/images/school-crest.png`),
      `${SITE_ORIGIN}/images/diamond-jubilee-logo.png`,
    ])
  );

  const schoolSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['School', 'EducationalOrganization', 'LocalBusiness'],
    '@id': `${SITE_ORIGIN}/#school`,
    name: school.schoolName || defaultSchoolSettings.schoolName,
    alternateName: [
      school.shortName || 'S.U.M. School',
      'Savariyappa Udaiyar Memorial Higher Secondary & Primary School',
      'S.U.M. Hr. Sec. & Primary School, Royappanpatti',
      'சவரியப்ப உடையார் நினைவு மேல்நிலை மற்றும் தொடக்கப் பள்ளி',
    ],
    url: SITE_ORIGIN,
    logo: resolveAbsoluteUrl(school.logoUrl, `${SITE_ORIGIN}/images/school-crest.png`),
    image: schoolImages,
    description:
      website.seoDescription ||
      'Savariyappa Udaiyar Memorial (S.U.M.) Higher Secondary & Primary School is a premier, government-aided co-educational school established in 1963 in Royappanpatti, Theni District, Tamil Nadu. Affiliated with Tamil Nadu State Board (DGE) with UDISE 33250800109.',
    foundingDate: school.establishedYear || '1963',
    email: school.email || 'sumschool.royappanpatti@gmail.com',
    ...(school.phone?.trim() ? { telephone: school.phone.trim() } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: school.address || defaultSchoolSettings.address,
      addressLocality: school.city || 'Royappanpatti',
      addressRegion: school.state || 'Tamil Nadu',
      postalCode: school.pincode || '625526',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 9.772386,
      longitude: 77.3412086,
    },
    ...(school.googleMapsUrl?.trim() ? { hasMap: school.googleMapsUrl.trim() } : {}),
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'https://schema.org/Monday',
          'https://schema.org/Tuesday',
          'https://schema.org/Wednesday',
          'https://schema.org/Thursday',
          'https://schema.org/Friday',
        ],
        opens: '09:00',
        closes: '16:30',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['https://schema.org/Saturday'],
        opens: '09:00',
        closes: '13:00',
      },
    ],
    priceRange: 'Free / Govt. Aided',
    alumni: [
      {
        '@type': 'Organization',
        name: 'S.U.M. School Alumni Association',
      },
    ],
    ...(sameAsLinks.length > 0 ? { sameAs: sameAsLinks } : {}),
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    url: SITE_ORIGIN,
    name: school.schoolName || 'S.U.M. Higher Secondary & Primary School',
    publisher: {
      '@id': `${SITE_ORIGIN}/#school`,
    },
    inLanguage: ['en-IN', 'ta-IN'],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schoolSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
    </>
  );
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

/**
 * BreadcrumbList Schema.org JSON-LD
 * Enables breadcrumb rich snippets in Google SERPs.
 */
export function BreadcrumbJsonLd({ items }: { items: BreadcrumbItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `https://www.sumschools.org${item.url}`,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export interface FaqItem {
  question: string;
  answer: string;
}

/**
 * FAQPage Schema.org JSON-LD
 * Enables rich FAQ dropdowns directly in Google Search results.
 */
export function FaqJsonLd({ items }: { items: FaqItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
