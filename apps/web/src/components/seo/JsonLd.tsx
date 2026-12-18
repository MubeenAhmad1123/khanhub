// apps/web/src/components/seo/JsonLd.tsx
import React from 'react';

interface JsonLdProps {
  data: Record<string, unknown>;
}

/**
 * Server-rendered JSON-LD structured data block.
 * Produces compact valid JSON inside <script type="application/ld+json">.
 */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
