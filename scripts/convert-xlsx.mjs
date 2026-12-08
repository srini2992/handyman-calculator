// Converts Basement_Material_List.xlsx (Materials tab) into src/data/catalog.seed.json
// Usage: node scripts/convert-xlsx.mjs /path/to/Basement_Material_List.xlsx
// Tools & PPE (sheet sections 10 & 11 except poly sheeting/trash bags) are intentionally dropped: MATERIALS ONLY.
import ExcelJS from 'exceljs';
import { writeFileSync } from 'node:fs';

const file = process.argv[2] ?? '/Users/srini/Downloads/Basement_Material_List.xlsx';
const KEYS = {
  1:'stud_92',2:'pt_plate',3:'top_plate',4:'header_2x6',5:'blocking',6:'nails_3in',7:'pins_22',8:'loads_22',9:'sill_seal',10:'fireblock_foam',11:'acoustic_sealant',12:'constr_adhesive',
  13:'dw_wall_8',14:'dw_mr_8',15:'dw_screws',16:'dw_tape',17:'dw_mud',18:'dw_setting',19:'corner_bead',
  20:'dw_ceil_12',21:'dwc_screws',22:'dwc_tape',23:'dwc_mud',
  24:'romex_14_2',25:'romex_12_2',27:'recessed_12pk',28:'box_1g',29:'box_2g',30:'box_4sq',31:'box_round',32:'tr_recep_10pk',33:'gfci_20',34:'sw_single',35:'sw_3way',36:'dimmer',37:'plate_1g_10pk',38:'plate_2g',39:'afci_15',40:'afci_20',41:'smoke_co',42:'bath_fan',43:'fan_duct',44:'fan_cap',45:'duct_clamps',46:'staples',47:'nail_plates',48:'nm_connectors',49:'wire_nuts',50:'tape_ties',
  51:'cat6',52:'spk_wire',53:'hdmi',54:'ent',55:'lv_brackets',56:'keystone',57:'sub_cable',
  58:'pex_half_red',59:'pex_half_blue',60:'pex_3q_red',61:'pex_3q_blue',62:'pex_elbow_half',63:'pex_coupling_half',64:'pex_tee_half',65:'pex_red_tee',66:'pex_elbow_3q',67:'pex_coupling_3q',68:'pex_red_coupling',69:'pex_mip_half',70:'pex_mip_3q',71:'pex_dropear',72:'angle_stop',73:'ball_valve_3q',74:'pushfit_3q',75:'rings_half',76:'rings_3q',77:'clips_half',78:'clips_3q',79:'shower_valve',80:'shower_head',81:'ptfe',
  82:'dwv_3',83:'dwv_2',84:'dwv_15',85:'fit_3',86:'fit_2',87:'fit_15',88:'cleanout',89:'shielded',90:'test_plugs',91:'pvc_cement',92:'flange',93:'shower_drain',94:'ptrap_kit',95:'faucet_supply',96:'toilet_kit',97:'hangers',
  98:'door_30',99:'door_36',100:'shims',
  101:'laminate',102:'poly_6mil',103:'underlayment',104:'transition',105:'floor_kit',
  132:'poly_4mil',133:'trash_bags',
};
const SECTION_OVERRIDE = { 132: 13, 133: 13 };
const DATE = '2026-12-01';

const query = (name) => name.replace(/\(.*?\)/g, ' ').replace(/[,/]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 9).join(' ');
// x(key, section, name, unit, price, buffer, note)
const x = (key, section, name, unit, price, buffer, note) => ({ key, section, name, unit, price, buffer, note, extra: true });
const EXTRAS = [
  x('stud_104',1,'2x4x104-5/8 in. stud (precut, 9 ft wall)','each',5.2,0.08,'Precut stud for 9 ft ceilings'),
  x('stud_116',1,'2x4x116-5/8 in. stud (precut, 10 ft wall)','each',7.9,0.08,'Precut stud for 10 ft ceilings'),
  x('dw_wall_12',2,'1/2 in. x 4x12 UltraLight drywall','sheet',19.8,0.1,'12 ft sheets: fewer butt joints, need two people and a lift for ceilings'),
  x('dw_mr_12',2,'1/2 in. x 4x12 Mold Tough drywall','sheet',31.5,0.1,'Bathroom walls, 12 ft sheets'),
  x('dw_ceil_8',3,'1/2 in. x 4x8 drywall (ceiling)','sheet',13.24,0.1,'8 ft ceiling sheets'),
  x('dw_ceil58_12',3,'5/8 in. x 4x12 drywall (ceiling, sag-resistant)','sheet',26,0.1,'Used when joists are 24 in. OC'),
  x('dw_ceil58_8',3,'5/8 in. x 4x8 drywall (ceiling, sag-resistant)','sheet',17.5,0.1,'Used when joists are 24 in. OC'),
  x('carpet_tile',9,'Commercial glue-down carpet tiles (media room)','sq ft',2.75,0.05,'Commercial carpet tiles, sold by carton'),
  x('carpet_glue',9,'Carpet tile adhesive, pressure-sensitive (1 gal)','gal',38,0,'Releasable glue-down adhesive for carpet tiles'),
  x('lvp_homedepot_9',9,'LVP plank 9 in. wide, click-lock w/ attached pad (Home Depot)','sq ft',3.29,0,'Luxury vinyl plank, 9 in. wide; sold by carton'),
  x('lvp_homedepot_13',9,'LVP plank 13 in. wide, click-lock w/ attached pad (Home Depot)','sq ft',4.19,0,'Luxury vinyl plank, 13 in. wide; sold by carton'),
  x('lvp_lowes_9',9,'LVP plank 9 in. wide, click-lock w/ attached pad (Lowes)','sq ft',3.39,0,'Luxury vinyl plank, 9 in. wide; sold by carton'),
  x('lvp_lowes_13',9,'LVP plank 13 in. wide, click-lock w/ attached pad (Lowes)','sq ft',4.29,0,'Luxury vinyl plank, 13 in. wide; sold by carton'),
  x('lvp_costco_9',9,'LVP plank 9 in. wide, click-lock w/ attached pad (Costco)','sq ft',2.79,0,'Luxury vinyl plank, 9 in. wide; sold by carton'),
  x('lvp_costco_13',9,'LVP plank 13 in. wide, click-lock w/ attached pad (Costco)','sq ft',3.49,0,'Luxury vinyl plank, 13 in. wide; sold by carton'),
  x('lvp_bestlaminate_9',9,'LVP plank 9 in. wide, click-lock w/ attached pad (BestLaminate)','sq ft',2.99,0,'Luxury vinyl plank, 9 in. wide; sold by carton'),
  x('lvp_bestlaminate_13',9,'LVP plank 13 in. wide, click-lock w/ attached pad (BestLaminate)','sq ft',3.79,0,'Luxury vinyl plank, 13 in. wide; sold by carton'),
  x('bar_rm_hd',11,'Ready-made home bar counter/cabinet, 5 ft (Home Depot)','each',899,0,'Ready-made bar unit with top; confirm dimensions and finish at the store'),
  x('bar_rm_lowes',11,'Ready-made home bar counter/cabinet, 5 ft (Lowes)','each',949,0,'Ready-made bar unit with top; confirm dimensions and finish at the store'),
  x('bar_rm_costco',11,'Ready-made home bar counter/cabinet, 6 ft (Costco)','each',1199,0,'Ready-made bar unit with top; confirm dimensions and finish at the store'),
  x('bar_rm_wayfair',11,'Ready-made home bar counter/cabinet, 5 ft (Wayfair)','each',1099,0,'Ready-made bar unit with top; confirm dimensions and finish at the store'),
  x('bar_rm_ikea',11,'Ready-made home bar counter/cabinet, 5 ft (IKEA)','each',749,0,'Ready-made bar unit with top; confirm dimensions and finish at the store'),
  x('bar_rm_amazon',11,'Ready-made home bar counter/cabinet, 5 ft (Amazon)','each',699,0,'Ready-made bar unit with top; confirm dimensions and finish at the store'),
  x('eq_projector',19,'4K projector (optional)','each',900,0,'Optional media equipment; contractor enters price'),
  x('eq_screen',19,'Projector screen, 120 in. fixed frame (optional)','each',450,0,'Optional media equipment; contractor enters price'),
  x('eq_mount',19,'Projector ceiling mount (optional)','each',60,0,'Optional media equipment; contractor enters price'),
  x('eq_receiver',19,'AV receiver 7.2 channel (optional)','each',500,0,'Optional media equipment; contractor enters price'),
  x('eq_speakers',19,'In-wall/in-ceiling speaker (each) (optional)','each',120,0,'Optional media equipment; contractor enters price'),
  x('eq_subwoofer',19,'Powered subwoofer (optional)','each',400,0,'Optional media equipment; contractor enters price'),
  x('eq_soundbar',19,'Soundbar (optional)','each',300,0,'Optional media equipment; contractor enters price'),
  x('eq_tv',19,'TV 75 in. (optional)','each',800,0,'Optional media equipment; contractor enters price'),
  x('eq_streamer',19,'Streaming box (optional)','each',60,0,'Optional media equipment; contractor enters price'),
  x('eq_panels',19,'Acoustic wall panels (each) (optional)','each',45,0,'Optional media equipment; contractor enters price'),
  x('subpanel_100',4,'100 A subpanel kit (main-lug, 20-space)','kit',185,0,'New subpanel when main panel has no spaces'),
  x('feeder_allow',4,'Subpanel feeder cable allowance (SER/THHN)','ft',6.5,0,'Feeder run from main panel to subpanel'),
  x('insul_batts',10,'R-13 unfaced fiberglass batts (or 2 in. rigid foam)','sq ft',0.95,0.05,'Perimeter wall insulation; ask the inspector which R-value is required'),
  x('insul_sealant',10,'Low-expansion foam sealant 12 oz','can',8.5,0.15,'Seal rim joist/penetrations'),
  x('bar_cabinet',11,'24 in. base cabinet (bar)','each',145,0,'Bar base cabinets'),
  x('bar_counter',11,'Bar countertop (laminate/butcher block)','sq ft',22,0.05,'Bar top'),
  x('bar_backsplash',11,'Bar backsplash material','sq ft',12,0.1,'Backsplash'),
  x('bar_brackets',11,'Countertop/shelf support brackets (pair)','pair',14,0,'Support for overhang and shelves'),
  x('bar_pulls',11,'Cabinet pulls/hardware','each',4,0,'One per cabinet'),
  x('bar_blocking',11,'2x4x8 stud (bar blocking)','each',3.26,0.1,'Backing for bar cabinets, shelves and TV'),
  x('bar_sink',11,'Bar/prep sink, stainless 15 in.','each',95,0,'Wet bar'),
  x('bar_faucet',11,'Bar faucet','each',85,0,'Wet bar'),
  x('bar_trap',11,'1-1/2 in. P-trap + drain kit (bar sink)','set',18,0,'Wet bar drain'),
  x('bar_supply',11,'Braided supply lines 20 in. (2-pk, bar)','pack',11,0,'Wet bar supply connections'),
  x('media_blocking',12,'2x4x8 stud (media room blocking)','each',3.26,0.1,'Backing for screen, speakers, wall mounts'),
  x('riser_joist',12,'2x6x8 SPF #2 (riser joists)','each',8.25,0.1,'Seating riser framing'),
  x('riser_ply',12,'3/4 in. x 4x8 plywood (riser deck)','sheet',52,0.1,'Seating riser deck'),
  x('riser_screws',12,'#9 x 2-1/2 in. deck screws 5 lb (riser)','box',29,0,'Riser fasteners'),
  x('riser_glue',12,'Construction adhesive 28 oz (riser)','tube',6,0.25,'Riser deck glue'),
  x('snd_drywall',12,'5/8 in. x 4x8 Type X drywall (sound layer)','sheet',16.5,0.1,'Extra layer on media-room walls'),
  x('snd_batts',12,'Sound-attenuation batts 3-1/2 in.','sq ft',0.85,0.05,'Media room wall cavities'),
  x('snd_clips',12,'Sound isolation clips, 25-pk','pack',95,0,'Decouple drywall layer'),
  x('snd_channel',12,'25 ga. hat channel 12 ft','each',8,0.05,'Channel for isolation clips'),
  x('snd_sealant',12,'Acoustical sealant 28 oz (media room)','tube',9,0.2,'Seal media-room perimeter'),
  x('zip_door',13,'Zipper dust-barrier door kit','kit',14,0,'Dust containment at stairs'),
  x('permit_allow',14,'Permit allowance (editable $/sq ft)','sq ft',1.5,0,'Building permit fees allowance'),
  x('dumpster',14,'Dumpster / haul-away allowance','each',450,0,'Demo and construction debris'),
  x('moisture_allow',14,'Moisture/waterproofing test + sealer allowance','each',350,0,'Plastic-sheet test, sealer, drain-tile inspection'),
  x('radon_kit',14,'Radon test kit','each',25,0,'Short-term radon test'),
  x('egress_allow',14,'Egress window install allowance','each',2800,0,'Required for sleeping rooms'),
  x('hvac_supply_reg',15,'Supply register 4x10','each',8.5,0.1,'Supply registers'),
  x('hvac_return',15,'Return air grille 14x6','each',14,0.1,'Return grilles'),
  x('hvac_boot',15,'Register boot + 6 in. collar','each',11,0,'One per register'),
  x('hvac_duct',15,'6 in. insulated flex duct 25 ft','each',38,0,'Branch duct per register'),
  x('hvac_foil',15,'Foil tape + duct mastic kit','kit',16,0,'Seal duct joints'),
  x('hvac_dehu',15,'Dehumidifier allowance (50-pint, with pump)','each',300,0,'Humidity control'),
  x('primer',16,'PVA drywall primer, 1 gal','gal',18,0.1,'Primer on new drywall'),
  x('paint_wall',16,'Interior latex wall paint, 1 gal','gal',32,0.1,'Wall paint'),
  x('paint_ceil',16,'Ceiling flat paint, 1 gal','gal',28,0.1,'Ceiling paint'),
  x('paint_caulk',16,'Paintable acrylic caulk 10 oz','tube',4,0.1,'Trim and corner caulk'),
  x('base_stick',16,'Baseboard 3-1/4 in. primed MDF 8 ft','each',9.5,0.1,'Baseboard'),
  x('casing',16,'Door casing 2-1/4 in. primed 7 ft','each',6.5,0.1,'Door casing'),
  x('trim_nails',16,'16-ga finish nails 2-1/2 in. (box)','box',22,0,'Trim fasteners'),
  x('handrail',16,'Stair handrail allowance (rail + brackets)','ft',22,0,'Code-compliant stair rail/guard allowance'),
  x('backer',17,'Cement backer board 3x5 ft','sheet',14.5,0.1,'Shower wall substrate'),
  x('tile',17,'Porcelain tile','sq ft',3.5,0.1,'Shower walls/floor and bath floor'),
  x('thinset',17,'Modified thinset 50 lb','bag',24,0,'Tile setting'),
  x('grout',17,'Sanded grout 25 lb','bag',18,0,'Tile grout'),
  x('membrane',17,'Waterproofing membrane kit (liquid, 1 gal)','kit',85,0,'Shower walls and floor'),
  x('backer_screws',17,'Backer board screws 1-1/4 in. (box)','box',12,0,'Backer fasteners'),
  x('backer_tape',17,'Alkali-resistant mesh tape roll','roll',8,0,'Backer seams'),
  x('fx_showerBase',18,'Shower base (owner/optional)','each',350,0,'Not included unless added'),
  x('fx_vanity',18,'Vanity with top (owner/optional)','each',450,0,'Not included unless added'),
  x('fx_toilet',18,'Toilet (owner/optional)','each',220,0,'Not included unless added'),
  x('fx_faucet',18,'Lavatory faucet (owner/optional)','each',120,0,'Not included unless added'),
  x('fx_countertop',18,'Countertop (owner/optional)','each',200,0,'Not included unless added'),
];

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.getWorksheet('Materials');
const items = [];
ws.eachRow((row, i) => {
  if (i < 6) return;
  const [, n, section, name, , buf, , unit, price, , , note, basis] = row.values;
  const key = KEYS[n];
  if (!key) return; // tools / PPE dropped
  const sec = SECTION_OVERRIDE[n] ?? parseInt(String(section), 10);
  items.push({
    key, section: sec, name: String(name), unit: String(unit), price: Number(price), buffer: Math.min(0.15, Number(buf)), returnable: Number(buf) > 0,
    query: query(String(name)), priceBasis: String(basis).startsWith('V') ? 'HD listing' : 'Estimate', priceDate: DATE, note: String(note ?? ''),
  });
});
for (const e of EXTRAS) {
  items.push({ key: e.key, section: e.section, name: e.name, unit: e.unit, price: e.price, buffer: e.buffer, returnable: e.buffer > 0, query: query(e.name), priceBasis: 'Estimate', priceDate: DATE, note: e.note });
}
writeFileSync(new URL('../src/data/catalog.seed.json', import.meta.url), JSON.stringify(items, null, 1));
console.log('catalog items:', items.length);
