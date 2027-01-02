'use client';

export type PrinterTransport = 'webusb' | 'webserial' | 'system';
export type PaperWidth = '80mm' | '58mm' | 'a4';

export interface DetectedPrinter {
  id: string;
  name: string;
  transport: PrinterTransport;
  vendorId?: number;
  productId?: number;
  serialNumber?: string;
  status?: string;
  isDefault?: boolean;
}

export interface SavedPrinterConfig {
  printer: DetectedPrinter | null;
  paperWidth: PaperWidth;
  autoPrint: boolean;
  autoOpenDrawer: boolean;
}

const STORAGE_KEY = 'drvenky_pos_printer_v1';

// Standard USB Printer Class (0x07) + popular thermal receipt printer vendor IDs
const THERMAL_USB_FILTERS: Array<{ classCode?: number; vendorId?: number }> = [
  { classCode: 7 }, // USB Printer Class
  { vendorId: 0x04b8 }, // Epson
  { vendorId: 0x0519 }, // Star Micronics
  { vendorId: 0x1504 }, // Bixolon
  { vendorId: 0x1d90 }, // Citizen
  { vendorId: 0x0fe6 }, // ICS / Rongta / Generic ESC/POS
  { vendorId: 0x0416 }, // Winbond / Xprinter
  { vendorId: 0x0483 }, // STMicro / Generic Thermal
  { vendorId: 0x1fc9 }, // NXP / Generic POS
  { vendorId: 0x20d1 }, // Simp / Generic Thermal
  { vendorId: 0x0dd4 }, // Custom Engineering
  { vendorId: 0x0d3a }, // Posiflex
];

let activeUsbDevice: any = null;
let activeSerialPort: any = null;

export function loadPrinterConfig(): SavedPrinterConfig {
  if (typeof window === 'undefined') {
    return { printer: null, paperWidth: '80mm', autoPrint: false, autoOpenDrawer: true };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { printer: null, paperWidth: '80mm', autoPrint: false, autoOpenDrawer: true };
    const parsed = JSON.parse(raw);
    return {
      printer: parsed.printer || null,
      paperWidth: parsed.paperWidth === '58mm' || parsed.paperWidth === 'a4' ? parsed.paperWidth : '80mm',
      autoPrint: Boolean(parsed.autoPrint),
      autoOpenDrawer: parsed.autoOpenDrawer !== false,
    };
  } catch {
    return { printer: null, paperWidth: '80mm', autoPrint: false, autoOpenDrawer: true };
  }
}

export function savePrinterConfig(cfg: SavedPrinterConfig) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {}
}

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as any).usb);
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as any).serial);
}

function formatUsbDevice(dev: any): DetectedPrinter {
  const name = [dev.manufacturerName, dev.productName].filter(Boolean).join(' ').trim() || `USB Printer (${dev.vendorId?.toString(16)}:${dev.productId?.toString(16)})`;
  return {
    id: `usb:${dev.vendorId}:${dev.productId}:${dev.serialNumber || '0'}`,
    name,
    transport: 'webusb',
    vendorId: dev.vendorId,
    productId: dev.productId,
    serialNumber: dev.serialNumber || undefined,
    status: 'Connected (USB)',
  };
}

/**
 * Re-attaches any previously authorized USB thermal printer silently on page load.
 */
export async function getAuthorizedUsbPrinters(): Promise<DetectedPrinter[]> {
  if (!isWebUsbSupported()) return [];
  try {
    const devices: any[] = await (navigator as any).usb.getDevices();
    if (devices.length > 0 && !activeUsbDevice) {
      activeUsbDevice = devices[0];
    }
    return devices.map(formatUsbDevice);
  } catch {
    return [];
  }
}

/**
 * Prompts the browser's USB device chooser to detect and pair a connected USB receipt printer.
 */
export async function detectUsbPrinter(): Promise<DetectedPrinter> {
  if (!isWebUsbSupported()) {
    throw new Error('WebUSB is not supported in this browser. Use Chrome or Edge, or choose System Printer.');
  }
  const usb = (navigator as any).usb;
  let device: any;
  try {
    device = await usb.requestDevice({ filters: THERMAL_USB_FILTERS });
  } catch (err: any) {
    if (err?.name === 'NotFoundError') {
      throw new Error('No USB printer was selected. Make sure the printer is powered on and connected via USB.');
    }
    throw err;
  }
  activeUsbDevice = device;
  return formatUsbDevice(device);
}

/**
 * Prompts the browser's Serial port chooser (for Bluetooth / COM-port thermal printers).
 */
export async function detectSerialPrinter(): Promise<DetectedPrinter> {
  if (!isWebSerialSupported()) {
    throw new Error('WebSerial is not supported in this browser. Use Chrome or Edge, or choose System Printer.');
  }
  const serial = (navigator as any).serial;
  let port: any;
  try {
    port = await serial.requestPort();
  } catch (err: any) {
    if (err?.name === 'NotFoundError') {
      throw new Error('No serial/Bluetooth printer port was selected.');
    }
    throw err;
  }
  activeSerialPort = port;
  const info = port.getInfo ? port.getInfo() : {};
  const label = info.usbVendorId
    ? `Serial Thermal Printer (${info.usbVendorId.toString(16)}:${(info.usbProductId || 0).toString(16)})`
    : 'Bluetooth / Serial Thermal Printer';
  return {
    id: `serial:${info.usbVendorId || 'port'}:${info.usbProductId || Date.now()}`,
    name: label,
    transport: 'webserial',
    vendorId: info.usbVendorId,
    productId: info.usbProductId,
    status: 'Connected (Serial)',
  };
}

function padLine(left: string, right: string, width: number): string {
  const cleanLeft = left.replace(/[^\x20-\x7E]/g, '');
  const cleanRight = right.replace(/[^\x20-\x7E]/g, '');
  const maxLeft = Math.max(4, width - cleanRight.length - 1);
  const clipped = cleanLeft.length > maxLeft ? cleanLeft.slice(0, maxLeft - 1) + '.' : cleanLeft;
  const spaces = Math.max(1, width - clipped.length - cleanRight.length);
  return clipped + ' '.repeat(spaces) + cleanRight;
}

export function buildEscPosReceipt(receipt: any, paperWidth: PaperWidth = '80mm'): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 42;
  const sep = '-'.repeat(cols);
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];

  const pushBytes = (...bytes: number[]) => chunks.push(new Uint8Array(bytes));
  const pushText = (text: string) => chunks.push(enc.encode(text + '\n'));

  const money = (v: any) => `Rs.${Number(v || 0).toFixed(2)}`;

  // Initialize printer
  pushBytes(0x1b, 0x40);
  // Center align + Bold
  pushBytes(0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01);
  pushText((receipt.store?.store_name || "Dr. Venky's Pet Store").toUpperCase());
  pushBytes(0x1b, 0x45, 0x00);
  if (receipt.store?.address_line1) pushText(receipt.store.address_line1);
  if (receipt.store?.phone) pushText(`Ph: ${receipt.store.phone}`);
  if (receipt.store?.tax_registration_number) pushText(`GSTIN: ${receipt.store.tax_registration_number}`);
  pushText(sep);

  // Left align
  pushBytes(0x1b, 0x61, 0x00);
  pushText(`Invoice: ${receipt.order?.invoice_number || 'TEST'}`);
  pushText(`Date: ${new Date(receipt.order?.created_at || Date.now()).toLocaleString('en-IN')}`);
  if (receipt.order?.customer_name || receipt.order?.customer_phone) {
    pushText(`Customer: ${receipt.order.customer_name || 'Walk-in'} ${receipt.order.customer_phone || ''}`.trim());
  }
  pushText(sep);

  for (const it of receipt.items || []) {
    const qtyLabel = `x${it.quantity}`;
    pushText(padLine(`${it.productName} ${qtyLabel}`, money(it.lineTotal), cols));
  }
  pushText(sep);

  if (Number(receipt.order?.subtotal || 0) > 0) {
    pushText(padLine('Subtotal', money(receipt.order.subtotal), cols));
  }
  if (Number(receipt.order?.discount_amount || 0) > 0) {
    pushText(padLine('Discount', `-${money(receipt.order.discount_amount)}`, cols));
  }
  if (Number(receipt.order?.tax_amount || 0) > 0) {
    const half = Number(receipt.order.tax_amount) / 2;
    pushText(padLine('CGST (50%)', money(half), cols));
    pushText(padLine('SGST (50%)', money(half), cols));
  }
  if (Number(receipt.order?.shipping_charge || 0) > 0) {
    pushText(padLine('Delivery', money(receipt.order.shipping_charge), cols));
  }

  pushBytes(0x1b, 0x45, 0x01);
  pushText(padLine('TOTAL', money(receipt.order?.total_amount), cols));
  pushBytes(0x1b, 0x45, 0x00);

  if (receipt.payments?.length) {
    pushText(sep);
    for (const p of receipt.payments) {
      pushText(padLine(`Paid (${String(p.method || '').replace('_', ' ').toUpperCase()})`, money(p.amount), cols));
      if (p.reference) {
        pushText(`  Ref: ${String(p.reference).slice(0, cols - 7)}`);
      }
    }
  }

  pushText(sep);
  pushBytes(0x1b, 0x61, 0x01);
  pushText("Thank you for shopping at Dr. Venky's!");
  pushText('\n\n\n');
  // Partial paper cut
  pushBytes(0x1d, 0x56, 0x42, 0x00);

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Standard ESC/POS RJ11 cash-drawer kick pulse (ESC p 0 25 250).
 */
export function buildCashDrawerKick(): Uint8Array {
  return new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]);
}

export async function openCashDrawer(transport: PrinterTransport): Promise<boolean> {
  if (transport !== 'webusb' && transport !== 'webserial') {
    throw new Error('Cash drawer kick requires a connected USB or Serial thermal printer.');
  }
  return printRawEscPos(buildCashDrawerKick(), transport);
}

export async function printRawEscPos(data: Uint8Array, transport: PrinterTransport): Promise<boolean> {
  if (transport === 'webusb') {
    if (!activeUsbDevice && isWebUsbSupported()) {
      const devs = await (navigator as any).usb.getDevices();
      if (devs.length > 0) activeUsbDevice = devs[0];
    }
    if (!activeUsbDevice) throw new Error('USB printer not connected. Click "Detect My Printer" to reconnect.');

    if (!activeUsbDevice.opened) await activeUsbDevice.open();
    if (!activeUsbDevice.configuration) await activeUsbDevice.selectConfiguration(1);

    const iface =
      activeUsbDevice.configuration.interfaces.find((i: any) =>
        i.alternates.some((a: any) => a.interfaceClass === 7),
      ) || activeUsbDevice.configuration.interfaces[0];
    await activeUsbDevice.claimInterface(iface.interfaceNumber);

    const endpoint = iface.alternates[0].endpoints.find((e: any) => e.direction === 'out');
    if (!endpoint) throw new Error('USB printer does not expose an OUT endpoint.');
    await activeUsbDevice.transferOut(endpoint.endpointNumber, data);
    return true;
  }

  if (transport === 'webserial') {
    if (!activeSerialPort) throw new Error('Serial printer not connected. Click "Pair Serial / Bluetooth" to reconnect.');
    if (!activeSerialPort.writable) {
      await activeSerialPort.open({ baudRate: 9600 });
    }
    const writer = activeSerialPort.writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
    return true;
  }

  return false;
}
