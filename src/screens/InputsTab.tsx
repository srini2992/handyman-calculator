import { BAR_OPTIONS, CFG, EQUIPMENT, FIXTURE_KEYS, FLOOR_SOURCES, inputsSchema, STATUSES, type Inputs } from '../engine';
import { Accordion, Banner, Card, NumField, Select, TextField, Toggle, num } from '../ui/ui';
import type { TabProps } from './types';

export default function InputsTab({ project, update, est }: TabProps) {
  const i = project.inputs;
  const set = (fn: (i: Inputs) => void) => update((p) => fn(p.inputs));
  const parsed = inputsSchema.safeParse(i);
  const c = est.ctx;
  const fxLabels: Record<string, string> = { showerBase: 'Shower base', vanity: 'Vanity', toilet: 'Toilet', faucet: 'Faucet', countertop: 'Countertop' };

  return (
    <div className="space-y-3">
      {est.warnings.map((w, k) => <Banner key={k} kind={k === 0 ? 'warn' : 'info'}>{w}</Banner>)}
      {!parsed.success && <Banner kind="error">Check inputs: {parsed.error.issues[0].path.join('.')} – {parsed.error.issues[0].message}</Banner>}

      <Card title="Project">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Client name" value={project.clientName} onChange={(v) => update((p) => { p.clientName = v; })} />
          <TextField label="Phone" type="tel" value={project.clientPhone} onChange={(v) => update((p) => { p.clientPhone = v; })} />
          <TextField label="Email" type="email" value={project.clientEmail} onChange={(v) => update((p) => { p.clientEmail = v; })} />
          <TextField label="Address" value={project.address} onChange={(v) => update((p) => { p.address = v; })} />
          <Select label="Status" value={project.status} onChange={(v) => update((p) => { p.status = v; })} options={STATUSES.map((s) => ({ value: s, label: s }))} />
          <TextField label="Version label" value={project.versionLabel} onChange={(v) => update((p) => { p.versionLabel = v; })} />
        </div>
        <TextField className="mt-3" label="Notes" multiline value={project.notes} onChange={(v) => update((p) => { p.notes = v; })} />
        <TextField className="mt-3" label="Scope exclusions (shown on the quote)" multiline value={project.exclusions} onChange={(v) => update((p) => { p.exclusions = v; })} />
      </Card>

      <Card title="Size & walls">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <NumField label="Total sq ft" suffix="sf" value={i.sqft} onChange={(v) => set((x) => { x.sqft = v; })} />
          <NumField label="Perimeter length" suffix="ft" value={i.perimLen} onChange={(v) => set((x) => { x.perimLen = v; })} />
          <NumField label="Perimeter height" suffix="ft" value={i.perimHeight} onChange={(v) => set((x) => { x.perimHeight = v; })} />
          <NumField label="Interior walls (total length)" suffix="ft" value={i.interiorLen} onChange={(v) => set((x) => { x.interiorLen = v; })} hint="Drywalled both sides" />
          <NumField label="Ceiling height" suffix="ft" value={i.ceilingHeight} onChange={(v) => set((x) => { x.ceilingHeight = v; })} hint={`Studs: ${c.studLabel}`} />
          <Select label="Perimeter treatment" value={i.perimTreatment} onChange={(v) => set((x) => { x.perimTreatment = v; })}
            options={[{ value: 'furred', label: 'Furred 2x4 wall' }, { value: 'framed', label: 'Already framed' }, { value: 'none', label: 'None' }]} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Select label="Wall drywall sheets" value={i.wallSheetLen} onChange={(v) => set((x) => { x.wallSheetLen = v; })}
            options={[{ value: 8, label: '4x8 ft (easier to carry)' }, { value: 12, label: '4x12 ft (fewer seams)' }]} />
          <Select label="Ceiling drywall sheets" value={i.ceilingSheetLen} onChange={(v) => set((x) => { x.ceilingSheetLen = v; })}
            options={[{ value: 12, label: '4x12 ft (fewer seams)' }, { value: 8, label: '4x8 ft' }]} />
        </div>
      </Card>

      <Card title="Rooms">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <NumField label="Full baths" value={i.fullBaths} onChange={(v) => set((x) => { x.fullBaths = Math.round(v); })} />
          <NumField label="Half baths" value={i.halfBaths} onChange={(v) => set((x) => { x.halfBaths = Math.round(v); })} />
          <NumField label="Storage room area" suffix="sf" value={i.storageSqft} onChange={(v) => set((x) => { x.storageSqft = v; })} hint="0 = none; unfinished, walled off" />
        </div>
        <Toggle label="Bedroom included" hint="Egress window required for sleeping rooms" checked={i.adv.bedroom} onChange={(b) => set((x) => { x.adv.bedroom = b; })} />
        {i.adv.bedroom && <NumField label="Egress windows" value={i.adv.egressWindows} onChange={(v) => set((x) => { x.adv.egressWindows = Math.round(v); })} />}
      </Card>

      <Card title="Ceiling">
        <Toggle label="Builder already finished the ceiling (bare drywall)" hint="Removes all ceiling drywall materials and ceiling taping/mud/sanding labor" checked={i.builderCeilingFinished} onChange={(b) => set((x) => { x.builderCeilingFinished = b; })} />
        <Toggle label="Ceiling needs paint" checked={i.ceilingNeedsPaint} onChange={(b) => set((x) => { x.ceilingNeedsPaint = b; })} />
      </Card>

      <Card title="Flooring (main area)">
        <div className="grid grid-cols-2 gap-3">
          <Select label="Type" value={i.flooring.type} onChange={(v) => set((x) => { x.flooring.type = v; })} options={[{ value: 'lvp', label: 'LVP (luxury vinyl plank)' }, { value: 'laminate', label: 'Laminate' }]} />
          {i.flooring.type === 'lvp' && <Select label="Plank width" value={i.flooring.width} onChange={(v) => set((x) => { x.flooring.width = v; })} options={[{ value: 9, label: '9 in. plank' }, { value: 13, label: '13 in. plank' }]} />}
          {i.flooring.type === 'lvp' && <Select className="col-span-2" label="Buy from" value={i.flooring.source} onChange={(v) => set((x) => { x.flooring.source = v; })} options={FLOOR_SOURCES.map((f) => ({ value: f.key as 'homedepot', label: f.label }))} />}
        </div>
      </Card>

      <Card title="Media room">
        <Toggle label="Media room" checked={i.media.enabled} onChange={(b) => set((x) => { x.media.enabled = b; })} />
        {i.media.enabled && (
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <NumField label="Width" suffix="ft" value={i.media.width} onChange={(v) => set((x) => { x.media.width = v; })} />
            <NumField label="Length" suffix="ft" value={i.media.length} onChange={(v) => set((x) => { x.media.length = v; })} />
            <Select label="Seating rows" value={i.media.rows} onChange={(v) => set((x) => { x.media.rows = v; })} options={[1, 2, 3].map((n) => ({ value: n, label: String(n) }))} />
            <Select label="Floor" value={i.media.floor} onChange={(v) => set((x) => { x.media.floor = v; })} options={[{ value: 'laminate', label: 'Same as main flooring' }, { value: 'carpet', label: 'Commercial glue-down carpet tiles' }]} />
            <div className="col-span-2"><Toggle label="Soundproofing" hint="Extra 5/8 in. layer, batts, clips and channel" checked={i.media.soundproof} onChange={(b) => set((x) => { x.media.soundproof = b; })} /></div>
          </div>
        )}
      </Card>

      {i.media.enabled && (
        <Card title="Optional media equipment">
          <p className="mb-2 text-xs text-stone-500">Switch on what you want priced. Enter quantity and unit price.</p>
          {EQUIPMENT.map((e) => {
            const o = i.equipment[e.key] ?? { on: false, qty: e.qty, price: 0 };
            return (
              <div key={e.key} className="flex items-center gap-2">
                <div className="flex-1"><Toggle label={e.label} checked={o.on} onChange={(b) => set((x) => { x.equipment[e.key] = { ...o, on: b }; })} /></div>
                <NumField className="w-16" small value={o.qty} onChange={(v) => set((x) => { x.equipment[e.key] = { ...o, qty: Math.round(v) }; })} />
                <NumField className="w-24" small suffix="$" value={o.price} onChange={(v) => set((x) => { x.equipment[e.key] = { ...o, price: v }; })} />
              </div>
            );
          })}
        </Card>
      )}

      <Card title="Bar">
        <div className="grid grid-cols-2 gap-3">
          <Select label="Bar counter" value={i.bar} onChange={(v) => set((x) => { x.bar = v; })} options={[{ value: 'none', label: 'None' }, { value: 'dry', label: 'Dry bar' }, { value: 'wet', label: 'Wet bar' }]} />
          {i.bar !== 'none' && <NumField label="Bar length" suffix="ft" value={i.barLength} onChange={(v) => set((x) => { x.barLength = v; })} />}
          {i.bar !== 'none' && <Select className="col-span-2" label="Bar counter type / source" value={i.barSource} onChange={(v) => set((x) => { x.barSource = v; })} options={BAR_OPTIONS.map((o) => ({ value: o.key, label: o.label }))} />}
        </div>
      </Card>

      <Card title="Finish scope & extras">
        <Toggle label="Paint & primer" checked={i.scope.paint} onChange={(b) => set((x) => { x.scope.paint = b; })} />
        <Toggle label="Trim / baseboard / casing" checked={i.scope.trim} onChange={(b) => set((x) => { x.scope.trim = b; })} />
        <Toggle label="Tile, backer board & membrane (shower + bath floors)" checked={i.scope.tile} onChange={(b) => set((x) => { x.scope.tile = b; })} />
        <Toggle label="HVAC registers & duct" checked={i.scope.hvac} onChange={(b) => set((x) => { x.scope.hvac = b; })} />
        <Toggle label="Dehumidifier allowance" checked={i.scope.dehumidifier} onChange={(b) => set((x) => { x.scope.dehumidifier = b; })} />
        <Toggle label="Insulation on perimeter walls" checked={i.adv.perimInsulation} onChange={(b) => set((x) => { x.adv.perimInsulation = b; })} />
        <NumField className="mt-2 max-w-[200px]" label="Stair handrail/guard allowance" suffix="ft" value={i.scope.stairRailFt} onChange={(v) => set((x) => { x.scope.stairRailFt = v; })} hint="0 = not included" />
      </Card>

      <Card title="Moisture, safety & electrical flags">
        <Toggle label="Moisture / waterproofing checklist" hint="Plastic-sheet test, sump, drain tile (adds an allowance line)" checked={i.adv.moistureFlag} onChange={(b) => set((x) => { x.adv.moistureFlag = b; })} />
        <Toggle label="Sump pump / waterproofing needed" hint="Flag only, not priced" checked={i.adv.sumpFlag} onChange={(b) => set((x) => { x.adv.sumpFlag = b; })} />
        <Toggle label="Radon test" checked={i.adv.radonFlag} onChange={(b) => set((x) => { x.adv.radonFlag = b; })} />
        <Toggle label="New subpanel needed" checked={i.adv.newSubpanel} onChange={(b) => set((x) => { x.adv.newSubpanel = b; })} />
      </Card>

      <Card title="Owner-supplied / optional fixtures">
        <p className="mb-2 text-xs text-stone-500">Added as priced lines when switched on. Enter the unit price.</p>
        {FIXTURE_KEYS.map((k) => (
          <div key={k} className="flex items-center gap-3">
            <div className="flex-1"><Toggle label={fxLabels[k]} checked={i.fixtures[k]?.on ?? false} onChange={(b) => set((x) => { x.fixtures[k] = { ...(x.fixtures[k] ?? { price: 0 }), on: b }; })} /></div>
            <NumField className="w-28" small suffix="$" value={i.fixtures[k]?.price ?? 0} onChange={(v) => set((x) => { x.fixtures[k] = { ...(x.fixtures[k] ?? { on: false }), price: v }; })} />
          </div>
        ))}
      </Card>

      <Accordion title="Advanced">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <NumField label="Stud spacing" suffix="in" value={i.adv.studSpacing} onChange={(v) => set((x) => { x.adv.studSpacing = v; })} />
          <Select label="Joist spacing" value={i.adv.joistSpacing} onChange={(v) => set((x) => { x.adv.joistSpacing = v; })} options={[{ value: 16, label: '16 in. OC' }, { value: 24, label: '24 in. OC (5/8 in. ceiling)' }]} />
          <NumField label="30 in. doors override" allowNull value={i.adv.doors30Override} onChange={(v) => set((x) => { x.adv.doors30Override = v == null ? null : Math.round(v); })} hint={`Auto: ${c.doors30}`} />
          <NumField label="36 in. doors override" allowNull value={i.adv.doors36Override} onChange={(v) => set((x) => { x.adv.doors36Override = v == null ? null : Math.round(v); })} hint={`Auto: ${c.doors36}`} />
          <NumField label="Existing plumbing → new bath" suffix="ft" value={i.adv.plumbingRunFt} onChange={(v) => set((x) => { x.adv.plumbingRunFt = v; })} />
          <NumField label="Sales tax" suffix="%" value={i.adv.taxRate} onChange={(v) => set((x) => { x.adv.taxRate = v; })} />
          <NumField label="Flooring waste" suffix="%" value={i.adv.wastePct} onChange={(v) => set((x) => { x.adv.wastePct = v; })} />
          <NumField label="Buffer % override (returnable items)" allowNull suffix="%" value={i.adv.bufferOverridePct} onChange={(v) => set((x) => { x.adv.bufferOverridePct = v; })} hint="Blank = catalog buffers" />
          <NumField label="Flooring carton" suffix="sf" value={i.adv.laminateCartonSqft} onChange={(v) => set((x) => { x.adv.laminateCartonSqft = v || CFG.floor.defaultCartonSqft; })} />
          <NumField label="Permit allowance" suffix="$/sf" value={i.adv.permitPerSqft} onChange={(v) => set((x) => { x.adv.permitPerSqft = v; })} />
          <NumField label="Dumpster / haul allowance" suffix="$" value={i.adv.dumpster} onChange={(v) => set((x) => { x.adv.dumpster = v; })} />
        </div>
        <Toggle label="Flooring has attached pad" hint="Off adds underlayment rolls" checked={i.adv.laminateAttachedPad} onChange={(b) => set((x) => { x.adv.laminateAttachedPad = b; })} />
      </Accordion>

      <Card title="Derived quantities (read-only)">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
          {([['Wall area', `${num(c.wallArea, 0)} sf`], ['Wall LF', `${num(c.LF, 0)} ft`], ['Rooms', c.roomCount], ['Doors', `${c.doors} (${c.doors30}×30, ${c.doors36}×36)`], ['Studs', c.studs], ['Lights', c.lights], ['Receptacles', c.receptacles], ['Circuits (light/rec)', `${c.lightCircuits}/${c.recCircuits}`], ['Fixtures', c.fixtures], ['Floor area', `${num(c.floorArea, 0)} sf`]] as [string, string | number][]).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 border-b border-stone-100 py-0.5 dark:border-stone-800"><dt className="text-stone-500">{k}</dt><dd className="font-medium">{v}</dd></div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
