import { FileJson, FileSpreadsheet } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import {
  type ComplaintDomain,
  type ComplaintReport,
  DOMAIN_META,
  SEVERITY_META,
} from '@/src/types/complaint';

interface TrendsAndSchemaViewProps {
  complaints: ComplaintReport[];
}

export function TrendsAndSchemaView({ complaints }: TrendsAndSchemaViewProps) {
  const total = complaints.length;
  const verifiedCount = complaints.filter((c) => c.status === 'community_verified').length;
  const highCriticalCount = complaints.filter(
    (c) => c.severity === 'high' || c.severity === 'critical'
  ).length;
  const totalValidations = complaints.reduce((acc, c) => acc + c.validationCount, 0);

  const domainCounts = (Object.keys(DOMAIN_META) as ComplaintDomain[]).map((domain) => {
    const count = complaints.filter((c) => c.domain === domain).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { domain, meta: DOMAIN_META[domain], count, pct };
  });

  const districtMap = new Map<string, number>();
  for (const item of complaints) {
    const d = item.district || 'Lainnya';
    districtMap.set(d, (districtMap.get(d) ?? 0) + 1);
  }
  const topDistricts = Array.from(districtMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const tagMap = new Map<string, number>();
  for (const item of complaints) {
    for (const tag of item.tags) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
  }
  const topTags = Array.from(tagMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const handleExportJson = () => {
    const standardized = complaints.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      domain: c.domain,
      tags: c.tags,
      severity: c.severity,
      status: c.status,
      coordinates: { latitude: c.latitude, longitude: c.longitude },
      locationLabel: c.locationLabel,
      district: c.district,
      images: c.images,
      authorName: c.authorName,
      authorHandle: c.authorHandle,
      validationCount: c.validationCount,
      createdAt: c.createdAt ? c.createdAt.toDate().toISOString() : null,
    }));
    downloadFile(
      JSON.stringify(
        {
          schemaVersion: '2.0.0',
          cityScope: 'Kota Palangka Raya',
          governance: 'independent-open-access-no-sla',
          exportedAt: new Date().toISOString(),
          recordCount: standardized.length,
          records: standardized,
        },
        null,
        2
      ),
      'pantaukota-palangkaraya-complaints.json',
      'application/json'
    );
  };

  const handleExportCsv = () => {
    const header = [
      'id',
      'authorName',
      'authorHandle',
      'title',
      'domain',
      'severity',
      'status',
      'district',
      'locationLabel',
      'latitude',
      'longitude',
      'imageCount',
      'validationCount',
      'tags',
    ];
    const rows = complaints.map((c) =>
      [
        c.id,
        csvCell(c.authorName),
        csvCell(c.authorHandle),
        csvCell(c.title),
        c.domain,
        c.severity,
        c.status,
        csvCell(c.district),
        csvCell(c.locationLabel),
        c.latitude,
        c.longitude,
        c.images.length,
        c.validationCount,
        csvCell(c.tags.join(';')),
      ].join(',')
    );
    downloadFile(
      [header.join(','), ...rows].join('\n'),
      'pantaukota-palangkaraya-complaints.csv',
      'text/csv'
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Top 4 KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Total Keluhan Palangka Raya</span>
          <p className="text-2xl font-bold tabular-nums">{total}</p>
          <span className="text-xs text-muted-foreground">Lintas 6 domain perkotaan</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Terverifikasi Komunitas</span>
          <p className="text-2xl font-bold tabular-nums">{verifiedCount}</p>
          <span className="text-xs text-muted-foreground">
            {totalValidations} konfirmasi warga
          </span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Dampak Tinggi & Kritis</span>
          <p className="text-2xl font-bold tabular-nums">{highCriticalCount}</p>
          <span className="text-xs text-muted-foreground">
            Tersebar di {districtMap.size} kecamatan
          </span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Keterikatan SLA Instansi</span>
          <p className="text-2xl font-bold tabular-nums">0%</p>
          <span className="text-xs text-muted-foreground">Independen · Data terbuka</span>
        </div>
      </div>

      {/* Domain Breakdown & District Hotspot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Distribusi Keluhan Lintas Domain</CardTitle>
            <CardDescription>
              Proporsi laporan terklasifikasi ke dalam enam domain standar perkotaan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {domainCounts.map(({ domain, meta, count, pct }) => (
              <div key={domain} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{meta.label}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {count} laporan ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: meta.colorHex }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Konsentrasi Wilayah & Tag Dominan</CardTitle>
            <CardDescription>
              Pemantauan kepadatan insiden berdasarkan kecamatan dan tag pencarian.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">
                Kecamatan dengan Laporan Terbanyak
              </h4>
              {topDistricts.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada data wilayah.</p>
              ) : (
                <div className="divide-y divide-border border border-border rounded-lg">
                  {topDistricts.map(([district, count]) => (
                    <div
                      key={district}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">Kec. {district}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {count} laporan
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">
                Tag Klasifikasi Populer
              </h4>
              {topTags.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada tag tercatat.</p>
              ) : (
                <p className="text-xs font-mono text-foreground leading-relaxed">
                  {topTags.map(([tag, count]) => `#${tag} (${count})`).join(' · ')}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">
                Distribusi Tingkat Dampak
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {(['low', 'medium', 'high', 'critical'] as const).map((sev) => {
                  const count = complaints.filter((c) => c.severity === sev).length;
                  return (
                    <div key={sev} className="rounded-lg border border-border p-2.5">
                      <span className="text-muted-foreground block">{SEVERITY_META[sev].label}</span>
                      <span className="text-base font-bold tabular-nums">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Open-Access Standardized Schema & Export */}
      <Card id="skema-data" className="min-w-0">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle>Struktur Data Terstandar (Ramping) & Ekspor Terbuka</CardTitle>
            <CardDescription>
              Seluruh catatan publik tersedia bebas untuk penelitian, audit warga, atau pemantauan pihak terkait tanpa perjanjian SLA.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button type="button" size="sm" variant="outline" onClick={handleExportJson}>
              <FileJson className="h-4 w-4" />
              <span>Unduh JSON</span>
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={handleExportCsv}>
              <FileSpreadsheet className="h-4 w-4" />
              <span>Unduh CSV</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="min-w-0">
          <pre className="w-full rounded-xl border border-border bg-secondary/50 p-3 sm:p-4 text-[11px] sm:text-xs font-mono overflow-x-auto whitespace-pre-wrap sm:whitespace-pre break-words text-foreground leading-relaxed">
{`{
  "entity": "ComplaintReport",
  "city": "Kota Palangka Raya",
  "domain": "infrastructure | sanitation | mobility | environment | utilities | public_safety",
  "severity": "low | medium | high | critical",
  "status": "reported | community_verified | archived",
  "coordinates": { "latitude": "number", "longitude": "number" },
  "district": "Pahandut | Jekan Raya | Sabangau | Bukit Batu | Rakumpit",
  "images": ["string (max 4 photos)"],
  "author": { "authorName": "string", "authorHandle": "string", "createdAt": "timestamp" },
  "validationCount": "integer"
}`}
          </pre>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function csvCell(val: string): string {
  const safe = val.replaceAll('"', '""');
  return `"${safe}"`;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
