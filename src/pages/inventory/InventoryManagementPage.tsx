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
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { BottomSheet, DataRowCard, FilterChips, IconTile, StatusChip } from '@/mobile/components/ui/Primitives';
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
  type RoomInventorySummaryItem,
  getInventoryCatalog,
  getInventoryTemplates,
  getPropertyRoomsInventorySummary,
  getRoomInventory,
  deleteRoomInventoryOverride,
  syncMasterInventory,
} from '@/api/inventoryApi';
import { InventoryCatalogTable } from '@/components/inventory/InventoryCatalogTable';
import { InventoryTemplatesManager } from '@/components/inventory/InventoryTemplatesManager';
import { BulkAssignInventoryModal } from '@/components/inventory/BulkAssignInventoryModal';
import { RoomInventoryDrawer } from '@/components/inventory/RoomInventoryDrawer';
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
  const [roomSummaries, setRoomSummaries] = useState<Record<string, RoomInventorySummaryItem>>({});

  // Room detail sheet & editor drawer state
  const [detailRoom, setDetailRoom] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [drawerRoom, setDrawerRoom] = useState<any | null>(null);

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
      const [catData, tplData, sumData] = await Promise.all([
        getInventoryCatalog(currentPropertyId),
        getInventoryTemplates(currentPropertyId),
        getPropertyRoomsInventorySummary(currentPropertyId),
      ]);
      setCatalog(catData || []);
      setTemplates(tplData || []);
      const sumMap: Record<string, RoomInventorySummaryItem> = {};
      for (const s of sumData || []) {
        if (s?.roomId) sumMap[s.roomId] = s;
      }
      setRoomSummaries(sumMap);
    } catch (err: any) {
      console.warn('Inventory loading notice:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentPropertyId]);

  const openRoomDetail = async (room: any) => {
    setDetailRoom(room);
    if (!currentPropertyId || !room?.id) return;
    setDetailLoading(true);
    try {
      const data = await getRoomInventory(currentPropertyId, room.id);
      setDetailData(data);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteOverride = async (overrideId: string) => {
    if (!currentPropertyId || !detailRoom?.id) return;
    try {
      await deleteRoomInventoryOverride(currentPropertyId, detailRoom.id, overrideId);
      toast({ title: 'Override removed' });
      const data = await getRoomInventory(currentPropertyId, detailRoom.id);
      setDetailData(data);
      loadData();
    } catch (err: any) {
      toast({ title: 'Could not remove override', description: err?.message, variant: 'destructive' });
    }
  };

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
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <p className="text-[12px] text-[var(--ms-ink-3)]">
                      Tap a room to inspect or customize its items.
                    </p>
                    {templates.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-[12px]"
                        onClick={() => {
                          setSelectedTemplateForAssign(templates[0] || null);
                          setBulkAssignOpen(true);
                        }}
                      >
                        <Layers className="h-3.5 w-3.5 mr-1.5" />
                        Bulk assign
                      </Button>
                    )}
                  </div>
                  {roomsList.map((room: any) => {
                    const summary = roomSummaries[room.id];
                    const tplId = summary?.templateId || room.inventoryTemplateId;
                    const tplName = summary?.templateName || templates.find((t: any) => t.id === tplId)?.name || null;
                    const beds = Number(room.totalBeds ?? room.capacity ?? 0);
                    const sharingLabel =
                      beds === 1 ? 'Single' : beds === 2 ? 'Double' : beds === 3 ? 'Triple' : beds > 0 ? `${beds}-sharing` : '';
                    const floorLabel = room.floorName || (room.floorNumber !== undefined ? `Floor ${room.floorNumber}` : '');
                    const previewItems = summary?.itemsPreview || [];
                    const previewText = previewItems.length > 0
                      ? previewItems
                          .slice(0, 4)
                          .map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ''}`)
                          .join(', ') + (previewItems.length > 4 ? ` +${previewItems.length - 4} more` : '')
                      : null;
                    const hasUsedInAgreements = Boolean(tplId || (summary?.itemCount ?? 0) > 0);
                    const metaLine = [
                      sharingLabel || `${beds} bed${beds === 1 ? '' : 's'}`,
                      floorLabel,
                      tplName ? `Template: ${tplName}` : 'No template',
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <DataRowCard
                        key={room.id}
                        left={<IconTile icon={<BedDouble className="h-4 w-4" />} tone="teal" size="md" />}
                        title={`Room ${room.roomNumber || '—'}`}
                        subtitle={previewText ? `${metaLine}\n${previewText}` : metaLine}
                        showChevron
                        footer={
                          (summary?.hasOverrides || hasUsedInAgreements) ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-2.5">
                              {summary?.hasOverrides && (
                                <StatusChip label="Differs from template" tone="pending" />
                              )}
                              {hasUsedInAgreements && (
                                <StatusChip
                                  label="Used in agreements"
                                  tone="success"
                                  icon={<CheckCircle2 className="h-3 w-3" />}
                                />
                              )}
                            </div>
                          ) : undefined
                        }
                        onClick={() => openRoomDetail(room)}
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

      {/* Room Detail Sheet */}
      <BottomSheet
        open={Boolean(detailRoom)}
        onClose={() => {
          setDetailRoom(null);
          setDetailData(null);
        }}
        title={detailRoom ? `Room ${detailRoom.roomNumber || '—'} Inventory` : 'Room Inventory'}
        footer={
          detailRoom ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  const tpl = templates.find((t) => t.id === detailData?.templateId) || templates[0] || null;
                  setDetailRoom(null);
                  setSelectedTemplateForAssign(tpl);
                  setBulkAssignOpen(true);
                }}
              >
                Change template
              </Button>
              <Button
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                onClick={() => {
                  const r = detailRoom;
                  setDetailRoom(null);
                  setDrawerRoom(r);
                }}
              >
                Edit room items
              </Button>
            </div>
          ) : undefined
        }
      >
        {detailLoading ? (
          <div className="flex items-center justify-center py-8 text-sm text-[var(--ms-ink-3)] gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> Loading room items...
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)] mb-2">
                Included Items ({detailData?.allResolved?.length || 0})
              </p>
              {!detailData?.allResolved?.length ? (
                <p className="text-xs text-[var(--ms-ink-3)] rounded-xl border border-dashed border-[var(--ms-border)] p-3">
                  No items assigned to this room yet. Assign a template or add custom room items.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {detailData.allResolved.map((item: any, idx: number) => (
                    <div
                      key={`${item.catalogItemId}-${item.bedId || 'room'}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--ms-ink)] truncate">
                          {item.name} {item.bedLabel ? `(${item.bedLabel})` : ''}
                        </p>
                        <p className="text-[11px] text-[var(--ms-ink-3)] capitalize">
                          {item.category || 'item'} · Condition: {item.condition || 'good'}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums text-[var(--ms-ink)] shrink-0 ml-2">
                        ×{item.qty}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {Array.isArray(detailData?.overrides) && detailData.overrides.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 mb-2">
                  Room-Specific Overrides ({detailData.overrides.length})
                </p>
                <div className="space-y-1.5">
                  {detailData.overrides.map((ov: any) => (
                    <div
                      key={ov.id}
                      className="flex items-center justify-between rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--ms-ink)] capitalize">
                          {ov.action.replace('_', ' ')}: {ov.name} (×{ov.qty})
                        </p>
                        {ov.note && (
                          <p className="text-[11px] text-[var(--ms-ink-3)]">{ov.note}</p>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-rose-500 shrink-0"
                        onClick={() => handleDeleteOverride(ov.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Room Inventory Editor Drawer */}
      <RoomInventoryDrawer
        open={Boolean(drawerRoom)}
        onOpenChange={(open) => {
          if (!open) setDrawerRoom(null);
        }}
        pgId={currentPropertyId || ''}
        room={drawerRoom}
        onUpdated={loadData}
      />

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

