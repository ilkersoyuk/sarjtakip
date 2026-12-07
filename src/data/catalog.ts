/** Yaklaşık net (kullanılabilir) kapasiteler; üretici verisiyle doğrulanmamıştır. */
export type BodyType = 'hatch' | 'sedan' | 'suv' | 'crossover' | 'wagon' | 'van' | 'coupe'

export interface CatalogEntry {
  brand: string
  model: string
  version?: string
  netKwh: number
  acLimitKw?: number
  body: BodyType
}

export const CATALOG_NOTE =
  'Katalog değerleri yaklaşıktır ve üreticiyle doğrulanmamıştır. Aracının kılavuzundaki net kapasiteyi kontrol et; gerekirse değiştir.'

type Row = [brand: string, model: string, version: string, net: number, ac: number, body: BodyType]

const rows: Row[] = [
  ['Tesla', 'Model 3', 'RWD', 57.5, 11, 'sedan'],
  ['Tesla', 'Model 3', 'Long Range', 75, 11, 'sedan'],
  ['Tesla', 'Model Y', 'RWD', 57.5, 11, 'crossover'],
  ['Tesla', 'Model Y', 'Long Range', 75, 11, 'crossover'],
  ['Tesla', 'Model S', '', 95, 11, 'sedan'],
  ['Tesla', 'Model X', '', 95, 11, 'suv'],
  ['Togg', 'T10X', 'V1 RWD', 52.4, 11, 'crossover'],
  ['Togg', 'T10X', 'V2 RWD', 88.5, 11, 'crossover'],
  ['Togg', 'T10X', 'V2 AWD', 88.5, 11, 'crossover'],
  ['Citroën', 'ë-C4', '', 46, 11, 'crossover'],
  ['Citroën', 'ë-C4 X', '', 54, 11, 'sedan'],
  ['Citroën', 'ë-C3', '', 44, 7.4, 'hatch'],
  ['Peugeot', 'e-208', '', 46, 7.4, 'hatch'],
  ['Peugeot', 'e-2008', '', 46, 7.4, 'crossover'],
  ['Peugeot', 'e-308', '', 51, 11, 'hatch'],
  ['Peugeot', 'e-3008', '', 73, 11, 'suv'],
  ['Opel', 'Corsa-e', '', 46, 7.4, 'hatch'],
  ['Opel', 'Mokka-e', '', 46, 7.4, 'crossover'],
  ['Opel', 'Astra Electric', '', 51, 11, 'hatch'],
  ['Fiat', '500e', '42 kWh', 37.3, 11, 'hatch'],
  ['Renault', 'Megane E-Tech', 'EV60', 60, 22, 'crossover'],
  ['Renault', 'Scenic E-Tech', '87 kWh', 80, 22, 'suv'],
  ['Renault', '5 E-Tech', '52 kWh', 52, 11, 'hatch'],
  ['Renault', 'Zoe', 'R135', 52, 22, 'hatch'],
  ['Renault', 'Kangoo E-Tech', '', 45, 11, 'van'],
  ['Dacia', 'Spring', '', 25, 6.6, 'hatch'],
  ['Hyundai', 'Kona Electric', '64 kWh', 64, 11, 'crossover'],
  ['Hyundai', 'Ioniq 5', '58 kWh', 54, 11, 'crossover'],
  ['Hyundai', 'Ioniq 5', '77 kWh', 74, 11, 'crossover'],
  ['Hyundai', 'Ioniq 6', '77 kWh', 74, 11, 'sedan'],
  ['Kia', 'Niro EV', '', 64.8, 11, 'crossover'],
  ['Kia', 'EV6', '77 kWh', 74, 11, 'crossover'],
  ['Kia', 'EV3', '81 kWh', 78, 11, 'crossover'],
  ['Kia', 'EV9', '', 96, 11, 'suv'],
  ['Volkswagen', 'ID.3', 'Pro', 58, 11, 'hatch'],
  ['Volkswagen', 'ID.3', 'Pro S', 77, 11, 'hatch'],
  ['Volkswagen', 'ID.4', 'Pro', 77, 11, 'suv'],
  ['Volkswagen', 'ID.5', 'Pro', 77, 11, 'crossover'],
  ['Volkswagen', 'ID.7', 'Pro', 77, 11, 'sedan'],
  ['Volkswagen', 'ID. Buzz', '', 77, 11, 'van'],
  ['Škoda', 'Enyaq', '60', 58, 11, 'suv'],
  ['Škoda', 'Enyaq', '85', 77, 11, 'suv'],
  ['Škoda', 'Elroq', '85', 77, 11, 'crossover'],
  ['Cupra', 'Born', '58 kWh', 58, 11, 'hatch'],
  ['Cupra', 'Born', '77 kWh', 77, 11, 'hatch'],
  ['Audi', 'Q4 e-tron', '40', 77, 11, 'suv'],
  ['Audi', 'Q6 e-tron', '', 95, 11, 'suv'],
  ['Audi', 'Q8 e-tron', '', 95, 11, 'suv'],
  ['Audi', 'e-tron GT', '', 84, 11, 'coupe'],
  ['BMW', 'i4', 'eDrive40', 81, 11, 'coupe'],
  ['BMW', 'i5', 'eDrive40', 81, 11, 'sedan'],
  ['BMW', 'iX1', 'xDrive30', 65, 11, 'crossover'],
  ['BMW', 'iX3', '', 74, 11, 'suv'],
  ['BMW', 'iX', 'xDrive50', 105, 11, 'suv'],
  ['BMW', 'i7', '', 102, 11, 'sedan'],
  ['Mini', 'Cooper SE', '', 41, 11, 'hatch'],
  ['Mercedes-Benz', 'EQA', '250', 66.5, 11, 'crossover'],
  ['Mercedes-Benz', 'EQB', '', 66.5, 11, 'suv'],
  ['Mercedes-Benz', 'EQE', '350', 89, 11, 'sedan'],
  ['Mercedes-Benz', 'EQS', '450+', 108, 22, 'sedan'],
  ['Volvo', 'EX30', '', 51, 11, 'crossover'],
  ['Volvo', 'EX40', '', 75, 11, 'suv'],
  ['Volvo', 'EX90', '', 107, 11, 'suv'],
  ['Polestar', 'Polestar 2', 'Long Range', 78, 11, 'coupe'],
  ['Polestar', 'Polestar 3', '', 107, 11, 'suv'],
  ['Porsche', 'Taycan', '', 79, 11, 'coupe'],
  ['Porsche', 'Macan Electric', '', 95, 11, 'suv'],
  ['Nissan', 'Leaf', '40 kWh', 39, 6.6, 'hatch'],
  ['Nissan', 'Leaf', '62 kWh', 59, 6.6, 'hatch'],
  ['Nissan', 'Ariya', '63 kWh', 63, 22, 'crossover'],
  ['MG', 'MG4', 'Standard', 49, 11, 'hatch'],
  ['MG', 'MG4', 'Long Range', 61.7, 11, 'hatch'],
  ['MG', 'ZS EV', '', 68, 11, 'suv'],
  ['BYD', 'Atto 3', '', 60.5, 7, 'suv'],
  ['BYD', 'Dolphin', '', 60, 11, 'hatch'],
  ['BYD', 'Seal', '', 82.5, 11, 'sedan'],
  ['Smart', '#1', '', 62, 22, 'crossover'],
  ['Smart', '#3', '', 62, 22, 'coupe'],
  ['Ford', 'Mustang Mach-E', 'Standard', 70, 11, 'crossover'],
  ['Ford', 'Mustang Mach-E', 'Extended', 88, 11, 'crossover'],
  ['Ford', 'Explorer Electric', '', 77, 11, 'suv'],
  ['Jaguar', 'I-Pace', '', 85, 7, 'crossover'],
  ['Toyota', 'bZ4X', '', 64, 6.6, 'suv'],
  ['Lexus', 'UX 300e', '', 54, 6.6, 'crossover'],
  ['Honda', 'e', '', 28.5, 7.4, 'hatch'],
  ['Mazda', 'MX-30', '', 30, 6.6, 'crossover'],
  ['Leapmotor', 'T03', '', 37.3, 6.6, 'hatch'],
  ['Leapmotor', 'C10', '', 70, 11, 'suv'],
]

export const CATALOG: CatalogEntry[] = rows.map(
  ([brand, model, version, netKwh, acLimitKw, body]) => ({
    brand,
    model,
    version: version || undefined,
    netKwh,
    acLimitKw,
    body,
  }),
)

export const BRANDS = [...new Set(CATALOG.map((c) => c.brand))].sort((a, b) =>
  a.localeCompare(b, 'tr'),
)

export const bodyFor = (brand: string, model: string): BodyType =>
  CATALOG.find((c) => c.brand === brand && c.model === model)?.body ?? 'crossover'
