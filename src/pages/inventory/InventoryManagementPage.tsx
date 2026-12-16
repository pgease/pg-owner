import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Layers,
  BedDouble,
  CheckCircle2,
  Loader2,
  RefreshCw,
  MoreVertical,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { DataRowCard, FilterChips, IconTile, StatusChip } from '@/mobile/components/ui/Primitives';
import { useAllRoomsAndCounts } from '@/hooks/usePropertyOwnerQueries';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useApp } from '@/context/AppContext';
import {
  type CatalogItem,
  type InventoryTemplate,
  getInventoryCatalog,
  getInventoryTemplates,
  syncMasterInventory,
} from '@/api/inventoryApi';
import { InventoryCatalogTable } from '@/components/inventory/InventoryCatalogTable';
import { InventoryTemplatesManager } from '@/components/inventory/InventoryTemplatesManager';
import { BulkAssignInventoryModal } from '@/components/inventory/BulkAssignInventoryModal';
import { toast } from '@/components/ui/use-toast';

export const InventoryManagementPage = () => {
  const navigate = useNavigate();
  const { selectedPgId, properties } = useApp();

  const validPgId = (id?: string | null) =>
    id && id !== 'undefined' && id !== 'null' && typeof id === 'string' && id.trim().length > 0
      ? id.trim()
      : '';

  const currentPropertyId = validPgId(selectedPgId) || validPgId(properties?.[0]?.id);

  const [activeTab, setActiveTab] = useState<'rooms' | 'templates' | 'catalog'>('rooms');
  const roomsQuery = useAllRoomsAndCounts(currentPropertyId || undefined);
  const roomsList: any[] = Array.isArray((roomsQuery.data as any)?.rooms)
    ? (roomsQuery.data as any).rooms
    : Array.isArray(roomsQuery.data)
      ? (roomsQuery.data as any[])
      : [];
  const [loading, setLoading] = useState(false);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [templates, setTemplates] = useState<InventoryTemplate[]>([]);

  // Bulk Assign Modal state
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [selectedTemplateForAssign, setSelectedTemplateForAssign] = useState<InventoryTemplate | null>(null);
  const [syncing, setSyncing] = useState(false);

  const handleSyncMaster = async () => {
    if (!currentPropertyId) return;
    setSyncing(true);
    try {
      const res = await syncMasterInventory(currentPropertyId);
      toast({
        title: 'Synced from Admin Master',
        description: res.syncedCount
          ? `Successfully synced ${res.syncedCount} standard assets from Admin Panel.`
          : 'Catalog synced with Admin Master library.',
      });
      loadData();
    } catch (err: any) {
      toast({
        title: 'Sync Failed',
        description: err.message || 'Could not sync master items from Admin Panel.',
        variant: 'destructive',
      });
    } finally {
      setSyncing(false);
    }
  };

  const loadData = async () => {
    if (!currentPropertyId) {
      setCatalog([]);
      setTemplates([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [catData, tplData] = await Promise.all([
        getInventoryCatalog(currentPropertyId),
        getInventoryTemplates(currentPropertyId),
      ]);
      setCatalog(catData || []);
      setTemplates(tplData || []);
    } catch (err: any) {
      console.warn('Inventory loading notice:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentPropertyId]);

  const handleOpenBulkAssign = (template: InventoryTemplate) => {
    setSelectedTemplateForAssign(template);
    setBulkAssignOpen(true);
  };

  return (
    <div className="space-y-5 pb-12 animate-fade-in">
      <PageHeader
        title="Room & Bed Inventory"
        description="Setup inventory templates once, bulk-assign to rooms, and include them in rental agreements."
        action={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                setSelectedTemplateForAssign(templates[0] || null);
                setBulkAssignOpen(true);
              }}
              disabled={templates.length === 0}
              className="h-9 text-xs bg-teal-600 hover:bg-teal-700 text-white font-semibold gap-1.5"
            >
              <Layers className="h-3.5 w-3.5" />
              Apply template to rooms
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9" aria-label="More inventory actions">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleSyncMaster} disabled={syncing || loading || !currentPropertyId}>
                  {syncing ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Package className="h-3.5 w-3.5 mr-2" />}
                  Update from master catalog
                </DropdownMenuItem>
                <DropdownMenuItem onClick={loadData} disabled={loading}>
                  <RefreshCw className={`h-3.5 w-3.5 mr-2 ${loading ? 'animate-spin' : ''}`} />
                  Refresh inventory
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      {!currentPropertyId ? (
        <div className="py-16 text-center rounded-2xl border border-[var(--gray-200)] bg-white p-8 max-w-md mx-auto">
          <Package className="h-10 w-10 text-teal-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[var(--gray-900)]">No PG Property Selected</h3>
          <p className="text-xs text-[var(--gray-500)] mt-1.5 leading-relaxed">
            Select a property from the top PG selector to view and manage its room & bed inventory.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {loading && (
            <div className="flex items-center gap-2 px-3 py-2 bg-teal-50/70 border border-teal-200/80 rounded-xl text-xs text-teal-700 animate-pulse">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
              <span>Updating inventory catalog and templates...</span>
            </div>
          )}

          <FilterChips
            value={activeTab}
            onChange={(v) => setActiveTab(v as 'rooms' | 'templates' | 'catalog')}
            items={[
              { id: 'rooms', label: 'Rooms', count: roomsList.length },
              { id: 'templates', label: 'Templates', count: templates.length },
              { id: 'catalog', label: 'Item catalog', count: catalog.length },
            ]}
          />

          {activeTab === 'rooms' ? (
            <div className="space-y-3">
              {roomsList.length === 0 ? (
                <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-6 text-center space-y-2">
                  <p className="text-[14px] font-semibold text-[var(--ms-ink)]">Set up room inventory in 2 steps</p>
                  <p className="text-[12.5px] text-[var(--ms-ink-3)]">
                    1. Create an inventory template · 2. Apply it to your rooms for rental agreements.
                  </p>
                  <Button
                    size="sm"
                    className="mt-2 bg-teal-600 hover:bg-teal-700 text-white"
                    onClick={() => setActiveTab('templates')}
                  >
                    Go to Templates
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {roomsList.map((room: any) => {
                    const tpl = templates.find((t: any) => t.id === room.inventoryTemplateId);
                    const beds = Number(room.totalBeds ?? room.capacity ?? 0);
                    return (
                      <DataRowCard
                        key={room.id}
                        left={<IconTile icon={<BedDouble className="h-4 w-4" />} tone="teal" size="md" />}
                        title={`Room ${room.roomNumber || '—'}`}
                        subtitle={`${beds} bed${beds === 1 ? '' : 's'}${tpl ? ` · Template: ${tpl.name}` : ' · No template assigned'}`}
                        status={
                          <StatusChip
                            label="Used in agreements"
                            tone="success"
                            icon={<CheckCircle2 className="h-3 w-3" />}
                          />
                        }
                        onClick={() => {
                          setSelectedTemplateForAssign(tpl || templates[0] || null);
                          setBulkAssignOpen(true);
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeTab === 'templates' ? (
            <InventoryTemplatesManager
              pgId={currentPropertyId || ''}
              catalog={catalog}
              templates={templates}
              onRefresh={loadData}
              onOpenBulkAssign={handleOpenBulkAssign}
            />
          ) : (
            <InventoryCatalogTable
              pgId={currentPropertyId || ''}
              catalog={catalog}
              onRefresh={loadData}
            />
          )}
        </div>
      )}

      {/* Bulk Assign Modal */}
      <BulkAssignInventoryModal
        open={bulkAssignOpen}
        onOpenChange={setBulkAssignOpen}
        pgId={currentPropertyId || ''}
        template={selectedTemplateForAssign}
        templates={templates}
        onSuccess={loadData}
      />
    </div>
  );
};

