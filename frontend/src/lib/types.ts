export interface SessionUser {
  id: number;
  nombre: string;
  correo: string;
}

export interface SessionAdmin {
  id: number;
  nombre: string;
}

export interface Session {
  user: SessionUser | null;
  admin: SessionAdmin | null;
  csrfToken: string;
}

export interface Category {
  id: number;
  nombre: string;
  /** Productos a la venta en la categoría. */
  productos: number;
}

export interface Family {
  id: number;
  nombre: string;
}

export interface Product {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  imagen: string | null;
  marca: string | null;
  color: string | null;
  categoria: string | null;
  /** Publicado en los últimos 30 días. */
  nuevo: boolean;
}

export type ProductOrder = 'recientes' | 'populares' | 'precio_asc' | 'precio_desc' | 'nombre';

export interface ProductDetail extends Product {
  idCategoria: number | null;
  familia: string | null;
  idFamilia: number | null;
  /** Unidades vendidas (pedidos no cancelados). */
  vendidos: number;
  similares: Product[];
}

export interface ProductPage {
  items: Product[];
  page: number;
  pages: number;
  total: number;
}

export interface CartItem {
  id: number;
  nombre: string;
  precio: number;
  imagen: string | null;
  cantidad: number;
  stock: number;
  disponible: boolean;
  subtotal: number;
}

export interface Cart {
  items: CartItem[];
  total: number;
  count: number;
}

export interface Profile {
  id: number;
  rut: string;
  nombre: string;
  correo: string;
  telefono: string | null;
  direccion: string | null;
}

export type OrderStatus = 'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado';
export type PaymentMethod = 'transferencia' | 'tarjeta' | 'efectivo';

export interface Order {
  id: number;
  total: number;
  estado: OrderStatus;
  fecha: string;
  metodoPago: PaymentMethod | null;
  productos?: number;
  /** Hasta 3 fotos de los productos del pedido (solo en el listado). */
  imagenes?: (string | null)[];
  direccionEnvio?: string | null;
  telefonoContacto?: string | null;
}

export interface OrderItem {
  id: number;
  nombre: string;
  imagen: string | null;
  cantidad: number;
  precio: number;
  subtotal: number;
}

export interface OrderDetail extends Order {
  items: OrderItem[];
  /** Seguimiento visible para el cliente: estados y fechas. */
  seguimiento: { estado: OrderStatus; fecha: string }[];
}

// --- Configuración pública de la tienda ---

export interface Horario {
  dia: string;
  horario: string;
}

export interface StoreSettings {
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  whatsapp: string | null;
  instagram: string | null;
  facebook: string | null;
  horarios: Horario[];
  /** Solo llega con sesión iniciada. */
  datosTransferencia: string | null;
  mediosPago: PaymentMethod[];
}

// --- Administración ---

export interface AdminCounts {
  pedidosPendientes: number;
  porEnviar: number;
  stockBajo: number;
}

export type DashboardPeriod = 7 | 30 | 90 | 365;

export interface Dashboard {
  periodo: { dias: DashboardPeriod; grano: 'day' | 'week' | 'month' };
  kpis: {
    ventas: number;
    ventasAnterior: number;
    pedidos: number;
    pedidosAnterior: number;
    ticketPromedio: number;
    ticketPromedioAnterior: number;
    clientesNuevos: number;
    clientesNuevosAnterior: number;
  };
  serie: { fecha: string; ventas: number; pedidos: number }[];
  topProductos: { id: number; nombre: string; unidades: number; ingresos: number }[];
  porCategoria: { categoria: string; ingresos: number }[];
  atencion: { pagosPorConfirmar: number; montoPorConfirmar: number; porEnviar: number; sinStock: number; stockBajo: number };
  stockCritico: { id: number; nombre: string; stock: number; imagen: string | null }[];
  ultimosPedidos: { id: number; total: number; estado: OrderStatus; fecha: string; metodoPago: PaymentMethod | null; cliente: string }[];
}

export interface AdminProduct {
  id: number;
  nombre: string;
  codigoBarras: string | null;
  imagen: string | null;
  precio: number;
  descripcion: string;
  marca: string | null;
  color: string | null;
  stock: number;
  estado: 'activo' | 'inactivo';
  fechaCreacion: string;
  idCategoria: number | null;
  categoria: string | null;
  idFamilia: number | null;
  familia: string | null;
  vendidos: number;
}

export interface AdminOrder extends Order {
  cliente: string;
  idCliente: number;
  correo: string;
}

export interface OrderHistoryEntry {
  id: number;
  estado: OrderStatus;
  nota: string | null;
  fecha: string;
  administrador: string | null;
}

export interface AdminOrderDetail extends AdminOrder {
  rut: string;
  nombreContacto: string;
  correoContacto: string;
  items: OrderItem[];
  historial: OrderHistoryEntry[];
}

export interface AdminCustomer extends Profile {
  creadoEn: string;
  pedidos: number;
  totalGastado: number;
  ultimoPedido: string | null;
}

export interface AdminCustomerDetail extends AdminCustomer {
  historialPedidos: Order[];
}

export interface AdminCategory {
  id: number;
  nombre: string;
  fechaCreacion: string;
  productos: number;
  familias: number;
}

export interface AdminFamily {
  id: number;
  nombre: string;
  idCategoria: number;
  categoria: string;
  productos: number;
}
