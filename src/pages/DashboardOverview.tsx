import { useDashboardData } from '@/hooks/useDashboardData';
import type { Beispieleingabe } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BeispieleingabeDialog } from '@/components/dialogs/BeispieleingabeDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconSearch, IconPencil, IconTrash,
  IconUsers, IconMail, IconPhone, IconCalendar, IconCategory,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a01f86d106b8f16256c0080';
const REPAIR_ENDPOINT = '/claude/build/repair';

const KATEGORIE_OPTIONS = LOOKUP_OPTIONS['beispieleingabe']?.['kategorie'] ?? [];

export default function DashboardOverview() {
  const { beispieleingabe, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [activeKategorie, setActiveKategorie] = useState<string>('alle');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Beispieleingabe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Beispieleingabe | null>(null);

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return beispieleingabe.filter(r => {
      const matchSearch = !s || [
        r.fields.vorname, r.fields.nachname, r.fields.email, r.fields.telefon,
      ].some(v => v?.toLowerCase().includes(s));
      const matchKat = activeKategorie === 'alle' || r.fields.kategorie?.key === activeKategorie;
      return matchSearch && matchKat;
    });
  }, [beispieleingabe, search, activeKategorie]);

  const kategorieCount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of beispieleingabe) {
      const k = r.fields.kategorie?.key ?? '_none';
      counts[k] = (counts[k] ?? 0) + 1;
    }
    return counts;
  }, [beispieleingabe]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleCreate = async (fields: Beispieleingabe['fields']) => {
    await LivingAppsService.createBeispieleingabeEntry(fields);
    fetchAll();
  };

  const handleEdit = async (fields: Beispieleingabe['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateBeispieleingabeEntry(editRecord.record_id, fields);
    fetchAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteBeispieleingabeEntry(deleteTarget.record_id);
    fetchAll();
    setDeleteTarget(null);
  };

  const openCreate = () => { setEditRecord(null); setDialogOpen(true); };
  const openEdit = (r: Beispieleingabe) => { setEditRecord(r); setDialogOpen(true); };

  return (
    <div className="space-y-6">
      {/* Header + KPIs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kontakte</h1>
          <p className="text-sm text-muted-foreground">{beispieleingabe.length} Einträge gesamt</p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto shrink-0">
          <IconPlus size={16} className="mr-2 shrink-0" />
          Neuer Kontakt
        </Button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Gesamt"
          value={String(beispieleingabe.length)}
          description="Alle Kontakte"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        {KATEGORIE_OPTIONS.slice(0, 3).map(opt => (
          <StatCard
            key={opt.key}
            title={opt.label}
            value={String(kategorieCount[opt.key] ?? 0)}
            description="Kontakte"
            icon={<IconCategory size={18} className="text-muted-foreground" />}
          />
        ))}
      </div>

      {/* Search + Kategorie Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
          <Input
            placeholder="Name, E-Mail oder Telefon suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2 flex-wrap shrink-0">
          <button
            onClick={() => setActiveKategorie('alle')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              activeKategorie === 'alle'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            Alle
          </button>
          {KATEGORIE_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => setActiveKategorie(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeKategorie === opt.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contact Cards Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
            <IconUsers size={28} className="text-muted-foreground" stroke={1.5} />
          </div>
          <p className="text-sm text-muted-foreground max-w-xs">
            {search || activeKategorie !== 'alle'
              ? 'Keine Kontakte gefunden. Passe deine Suche an.'
              : 'Noch keine Kontakte. Lege jetzt den ersten an.'}
          </p>
          {!search && activeKategorie === 'alle' && (
            <Button size="sm" onClick={openCreate}>
              <IconPlus size={14} className="mr-1" />
              Ersten Kontakt anlegen
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(r => (
            <ContactCard
              key={r.record_id}
              record={r}
              onEdit={() => openEdit(r)}
              onDelete={() => setDeleteTarget(r)}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <BeispieleingabeDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={editRecord ? handleEdit : handleCreate}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Beispieleingabe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Beispieleingabe']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Kontakt löschen"
        description={`Möchtest du "${deleteTarget?.fields.vorname ?? ''} ${deleteTarget?.fields.nachname ?? ''}" wirklich löschen? Dieser Vorgang kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function ContactCard({
  record,
  onEdit,
  onDelete,
}: {
  record: Beispieleingabe;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { vorname, nachname, email, telefon, geburtsdatum, kategorie, bemerkungen } = record.fields;
  const fullName = [vorname, nachname].filter(Boolean).join(' ') || 'Unbekannt';
  const initials = [vorname?.[0], nachname?.[0]].filter(Boolean).join('').toUpperCase() || '?';

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col">
      {/* Card Header */}
      <div className="bg-muted/40 px-4 pt-5 pb-4 flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-base font-bold shrink-0">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground truncate text-base leading-tight">{fullName}</p>
          {kategorie && (
            <Badge variant="secondary" className="mt-1 text-xs px-2 py-0.5">
              {kategorie.label}
            </Badge>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="px-4 py-3 space-y-2 flex-1">
        {email && (
          <div className="flex items-center gap-2 min-w-0">
            <IconMail size={14} className="text-muted-foreground shrink-0" />
            <a
              href={`mailto:${email}`}
              className="text-sm text-muted-foreground hover:text-foreground truncate transition-colors"
              onClick={e => e.stopPropagation()}
            >
              {email}
            </a>
          </div>
        )}
        {telefon && (
          <div className="flex items-center gap-2 min-w-0">
            <IconPhone size={14} className="text-muted-foreground shrink-0" />
            <a
              href={`tel:${telefon}`}
              className="text-sm text-muted-foreground hover:text-foreground truncate transition-colors"
              onClick={e => e.stopPropagation()}
            >
              {telefon}
            </a>
          </div>
        )}
        {geburtsdatum && (
          <div className="flex items-center gap-2 min-w-0">
            <IconCalendar size={14} className="text-muted-foreground shrink-0" />
            <span className="text-sm text-muted-foreground truncate">{formatDate(geburtsdatum)}</span>
          </div>
        )}
        {bemerkungen && (
          <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
            {bemerkungen}
          </p>
        )}
      </div>

      {/* Card Actions */}
      <div className="px-4 pb-4 flex gap-2">
        <Button variant="outline" size="sm" className="flex-1" onClick={onEdit}>
          <IconPencil size={14} className="mr-1.5 shrink-0" />
          Bearbeiten
        </Button>
        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0" onClick={onDelete}>
          <IconTrash size={14} />
        </Button>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-10 flex-1" />
        <Skeleton className="h-10 w-48" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte lade die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Repariere...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte wende dich an den Support.</p>}
    </div>
  );
}
