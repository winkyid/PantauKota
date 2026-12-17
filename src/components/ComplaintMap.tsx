import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Layers, LocateFixed } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  type ComplaintDomain,
  type ComplaintReport,
  DOMAIN_META,
  SEVERITY_META,
} from '@/src/types/complaint';

export type FreeMapLayerId = 'osm_dark' | 'osm_standard' | 'osm_hot' | 'opentopomap';

interface MapLayerOption {
  id: FreeMapLayerId;
  label: string;
  url: string;
  attribution: string;
  maxNativeZoom: number;
  className?: string;
}

const FREE_MAP_LAYERS: Record<FreeMapLayerId, MapLayerOption> = {
  osm_dark: {
    id: 'osm_dark',
    label: 'OpenStreetMap Gelap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 19,
    className: 'osm-dark-tiles',
  },
  osm_standard: {
    id: 'osm_standard',
    label: 'OpenStreetMap Standar',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 19,
  },
  osm_hot: {
    id: 'osm_hot',
    label: 'OSM Jalan & Wilayah',
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, HOT',
    maxNativeZoom: 18,
  },
  opentopomap: {
    id: 'opentopomap',
    label: 'OpenTopoMap Topografi',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap',
    maxNativeZoom: 16,
  },
};

const LAYER_ORDER: FreeMapLayerId[] = ['osm_dark', 'osm_standard', 'osm_hot', 'opentopomap'];

const PALANGKA_RAYA_ZONES: { label: string; coords: [number, number]; zoom: number }[] = [
  { label: 'Pusat Kota', coords: [-2.2136, 113.9108], zoom: 13 },
  { label: 'Pahandut', coords: [-2.2089, 113.9278], zoom: 14 },
  { label: 'Jekan Raya', coords: [-2.1924, 113.8895], zoom: 13 },
  { label: 'Sabangau', coords: [-2.2662, 113.9024], zoom: 13 },
  { label: 'Bukit Batu', coords: [-2.0114, 113.7392], zoom: 12 },
  { label: 'Rakumpit', coords: [-1.8835, 113.6684], zoom: 12 },
];

interface ComplaintMapProps {
  complaints: ComplaintReport[];
  selectedId: string | null;
  onSelectComplaint: (complaint: ComplaintReport) => void;
  pickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
  compactControls?: boolean;
}

// Kota Palangka Raya, Kalimantan Tengah
const PALANGKA_RAYA_CENTER: [number, number] = [-2.2136, 113.9108];

export function ComplaintMap({
  complaints,
  selectedId,
  onSelectComplaint,
  pickMode = false,
  pickedCoords = null,
  onPickCoords,
  heightClass = 'h-[480px] lg:h-[560px]',
  compactControls = false,
}: ComplaintMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.CircleMarker | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);

  const [layerId, setLayerId] = useState<FreeMapLayerId>('osm_dark');
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [locating, setLocating] = useState(false);

  // Initialize Leaflet map centered on Kota Palangka Raya
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickedCoords
      ? [pickedCoords.lat, pickedCoords.lng]
      : PALANGKA_RAYA_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: pickMode ? 14 : 13,
      minZoom: 10,
      maxZoom: 19,
      zoomControl: !compactControls,
    });

    const markersGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersGroup;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (observer && containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      pickMarkerRef.current = null;
      baseLayerRef.current = null;
    };
  }, []);

  // Apply selected 100% pure-free OSM-based tile layer with safe maxNativeZoom scaling
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    const config = FREE_MAP_LAYERS[layerId];
    const layer = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxNativeZoom: config.maxNativeZoom,
      maxZoom: 19,
      className: config.className ?? '',
    }).addTo(map);
    baseLayerRef.current = layer;
  }, [layerId]);

  // Handle pickMode click listener
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (pickMode && onPickCoords) {
        onPickCoords({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickMode, onPickCoords]);

  // Render picked location marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickMarkerRef.current) {
      map.removeLayer(pickMarkerRef.current);
      pickMarkerRef.current = null;
    }

    if (pickedCoords) {
      const marker = L.circleMarker([pickedCoords.lat, pickedCoords.lng], {
        radius: 9,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#3B82F6',
        fillOpacity: 0.95,
      }).addTo(map);
      marker.bindTooltip('Titik Lokasi Terpilih', { direction: 'top', offset: [0, -6] });
      pickMarkerRef.current = marker;
    }
  }, [pickedCoords]);

  // Render complaint pins
  useEffect(() => {
    const group = markersLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    for (const item of complaints) {
      if (Number.isNaN(item.latitude) || Number.isNaN(item.longitude)) continue;

      const domainInfo = DOMAIN_META[item.domain as ComplaintDomain] ?? DOMAIN_META.infrastructure;
      const isSelected = item.id === selectedId;
      const severityWeight = SEVERITY_META[item.severity]?.weight ?? 2;
      const radius = isSelected ? 11 : 6 + severityWeight;

      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius,
        color: isSelected ? '#F8FAFC' : '#0F172A',
        weight: isSelected ? 3 : 2,
        fillColor: domainInfo.colorHex,
        fillOpacity: item.status === 'archived' ? 0.45 : 0.92,
      });

      marker.bindTooltip(
        `<div style="font-family: 'Public Sans', sans-serif; font-size: 12px; line-height: 1.35;">
          <div style="font-weight: 600; max-width: 220px; white-space: normal;">${escapeHtml(item.title)}</div>
          <div style="opacity: 0.78; margin-top: 2px;">${escapeHtml(domainInfo.shortLabel)} &middot; ${escapeHtml(item.district)}</div>
        </div>`,
        { direction: 'top', offset: [0, -6] }
      );

      marker.on('click', () => {
        onSelectComplaint(item);
      });

      marker.addTo(group);
    }
  }, [complaints, selectedId, onSelectComplaint]);

  // Center on selected complaint smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId || pickMode) return;
    const target = complaints.find((c) => c.id === selectedId);
    if (target) {
      map.panTo([target.latitude, target.longitude], { animate: true, duration: 0.35 });
    }
  }, [selectedId, complaints, pickMode]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        mapRef.current?.setView([coords.lat, coords.lng], 15, { animate: true });
        if (pickMode && onPickCoords) {
          onPickCoords(coords);
        }
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="relative w-full overflow-hidden rounded-lg border border-border bg-secondary">
        <div
          ref={containerRef}
          className={`w-full ${heightClass} ${pickMode ? 'cursor-crosshair' : ''}`}
          aria-label="Peta interaktif keluhan publik Kota Palangka Raya"
        />

        {/* Top-right functional map controls */}
        <div className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 z-20 flex flex-col items-end gap-2 max-w-[calc(100%-3.5rem)]">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-card/95 h-8 sm:h-9 px-2.5 sm:px-3 text-[11px] sm:text-xs shadow-xs"
              onClick={handleUseCurrentGps}
              disabled={locating}
            >
              <LocateFixed className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">{locating ? 'GPS...' : 'Lokasi'}</span>
              <span className="hidden sm:inline">{locating ? 'Mencari GPS...' : 'Lokasi Saya'}</span>
            </Button>

            {!compactControls && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="bg-card/95 h-8 sm:h-9 px-2.5 sm:px-3 text-[11px] sm:text-xs shadow-xs"
                onClick={() => setLayerMenuOpen((prev) => !prev)}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[96px] sm:max-w-none truncate">
                  {FREE_MAP_LAYERS[layerId].label}
                </span>
              </Button>
            )}
          </div>

          {!compactControls && layerMenuOpen && (
            <div className="w-48 sm:w-52 rounded-md border border-border bg-card p-1 shadow-lg">
              {LAYER_ORDER.map((id) => {
                const option = FREE_MAP_LAYERS[id];
                const active = layerId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setLayerId(id);
                      setLayerMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-sm text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary text-primary-foreground font-medium'
                        : 'text-foreground hover:bg-secondary'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom-left coordinate / legend strip */}
        <div className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-20 flex flex-wrap items-center gap-2 rounded-md border border-border bg-card/95 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs text-muted-foreground max-w-[calc(100%-1.25rem)]">
          {pickMode ? (
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Crosshair className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>Klik peta Kota Palangka Raya untuk menentukan koordinat</span>
            </span>
          ) : (
            <span className="tabular-nums truncate">
              <strong className="font-semibold text-foreground">{complaints.length}</strong> titik laporan · Kota Palangka Raya
            </span>
          )}
        </div>
      </div>

      {/* Quick Kecamatan Navigation Strip for Kota Palangka Raya */}
      {!compactControls && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
          <span className="text-xs text-muted-foreground mr-1 whitespace-nowrap shrink-0">
            Fokus:
          </span>
          {PALANGKA_RAYA_ZONES.map((zone) => (
            <button
              key={zone.label}
              type="button"
              onClick={() => mapRef.current?.setView(zone.coords, zone.zoom, { animate: true })}
              className="px-2.5 py-1 rounded-md border border-border bg-card hover:bg-secondary text-xs text-foreground transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {zone.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
