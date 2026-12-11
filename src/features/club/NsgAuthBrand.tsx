import React from 'react';

export function withNsgAuthBrand(path: string, branded: boolean): string {
  if (!branded) return path;
  const [pathname, query] = path.split('?');
  const params = new URLSearchParams(query);
  params.set('brand', 'nsg');
  return `${pathname}?${params}`;
}

export function NsgAuthBrand() {
  return (
    <div className="mb-5 flex items-center gap-3">
      <img src="/logos/nsg-goelsental.png" width={56} height={56} alt="" className="shrink-0" />
      <div>
        <p className="text-xl font-black leading-tight text-white">NSG Gölsental</p>
        <p className="text-xs text-white/65">Powered by SpielzeitApp</p>
      </div>
    </div>
  );
}
