import { calcularSaldoDestino, resumenReparto } from '../operaciones-carga/resumen-reparto';
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { CreateGuiaOperativaDto } from './dto/create-guias-operativa.dto';
import { UpdateGuiaOperativaDto } from './dto/update-guias-operativa.dto';
import { QueryGuiasOperativasDto } from './dto/query-guias-operativas.dto';
import { Prisma } from '@prisma/client';
import type { PaginatedResult } from '../../common/interfaces/paginated-result.interface';
// Elimina importaciones de CreateGuiaDetalleDto, UpdateGuiaDetalleDto

@Injectable()
export class GuiasOperativasService {
  constructor(private prisma: PrismaService) { }

  async create(createDto: CreateGuiaOperativaDto) {
    const item = await this.prisma.scoped.items_reparto.findUnique({ where: { id_item_reparto: createDto.id_item_reparto }, include: { detalle_carga: true } });
    if (!item) throw new NotFoundException('Destino no encontrado.');
    const guias = await this.emitirOperacion(Number(item.detalle_carga.id_operacion), Number(item.id_item_reparto));
    return guias[0];
  }

  async emitirOperacion(operacionId: number, itemId?: number) {
    if (!Number.isSafeInteger(operacionId) || operacionId <= 0 ||
      (itemId !== undefined && (!Number.isSafeInteger(itemId) || itemId <= 0)))
      throw new BadRequestException('La operación y el destino deben ser identificadores válidos.');
    return this.prisma.scoped.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id_operacion FROM operaciones_carga WHERE id_operacion = ${BigInt(operacionId)} AND id_empresa = ${this.prisma.empresaId} FOR UPDATE`;
      const op = await tx.operaciones_carga.findUnique({ where: { id_operacion: operacionId }, include: { empresas: true, camiones: true, usuarios_operaciones_carga_id_repartidor_asignadoTousuarios: true, distritos_operaciones_carga_id_ubigeo_origenTodistritos: true, distritos_operaciones_carga_id_ubigeo_destinoTodistritos: true } });
      if (!op) throw new NotFoundException('Operación no encontrada.');
      if (!['en_transito','repartiendo'].includes(op.estado || '')) throw new BadRequestException('La emisión requiere una carga en tránsito o reparto.');
      const cargas = await tx.detalle_carga.findMany({ where: { id_operacion: operacionId }, include: { detalle_carga_calidades: true, items_reparto: { include: { items_reparto_detalle: true, entregas: true, resoluciones_reparto: true } } } });
      const items = await tx.items_reparto.findMany({ where: { detalle_carga: { id_operacion: operacionId }, ...(itemId ? { id_item_reparto: itemId } : {}) }, include: {
        clientes: true, puestos: { include: { lugares_operativos: true } }, guias_operativas: true, entregas: true, resoluciones_reparto: true,
        detalle_carga: { include: { frutas: true, variedades: true, tipos_jaba: true, clientes: true } },
        items_reparto_detalle: { include: { detalle_carga_calidades: { include: { calidades: true } } } },
      } });
      if (!items.length) throw new BadRequestException('No hay destinos para emitir.');
      const guias: any[] = [];
      for (const item of items) {
        const activas = item.guias_operativas.filter((g) => !['anulada','reemplazada'].includes(g.estado || ''));
        const vigente = activas.find((g) => g.cobertura);
        if (vigente) { guias.push(vigente); continue; }
        if (calcularSaldoDestino(item).saldo === 0) {
          if (activas[0]) guias.push(activas[0]);
          continue;
        }
        if (activas.length) throw new BadRequestException('El destino tiene una guía histórica sin cobertura y saldo pendiente. Revisa el documento antes de emitir otra guía.');
        if (item.entregas.length) throw new BadRequestException('El destino tiene entregas históricas sin guía vigente. Requiere revisión documental.');
        const detalle = item.detalle_carga;
        const linea = cargas.find(carga => carga.items_reparto.some(destino => destino.id_item_reparto === item.id_item_reparto));
        if (!linea) throw new BadRequestException('El destino no pertenece a la carga.');
        const resumen = resumenReparto([linea]);
        const destino = resumen.lineas[0].destinos.find(destino => destino.id_item_reparto === item.id_item_reparto);
        if (!destino || destino.destinoIncompleto || destino.desgloseInvalido || resumen.excesosAsignacion || resumen.excesosClasificacion || resumen.excesosCalidad)
          throw new BadRequestException('Revisa el receptor, puesto y cantidades de este destino antes de emitir su guía.');
        if (item.cantidad_asignada <= 0 || (detalle.es_reparto && item.items_reparto_detalle.reduce((sum, d) => sum + d.cantidad, 0) !== item.cantidad_asignada))
          throw new BadRequestException('Completa el desglose del destino antes de emitir su guía.');
        const cobertura = JSON.parse(JSON.stringify({ version: 1, tipo: 'item_completo',
          documento: { empresa: op.empresas, repartidor: op.usuarios_operaciones_carga_id_repartidor_asignadoTousuarios,
            item: { id_item_reparto: item.id_item_reparto, cantidad_asignada: item.cantidad_asignada, seccion: item.seccion,
              clientes: item.clientes, puestos: item.puestos, items_reparto_detalle: item.items_reparto_detalle,
              detalle_carga: { ...detalle, operaciones_carga: op } } },
          id_operacion: op.id_operacion, id_detalle_carga: item.id_detalle_carga, id_item_reparto: item.id_item_reparto,
          cantidad: item.cantidad_asignada, id_cliente_receptor: item.id_cliente_receptor, id_puesto: item.id_puesto,
          receptor: item.clientes, puesto: item.puestos, producto: detalle.frutas, variedad: detalle.variedades,
          tipo_jaba: detalle.tipos_jaba, emisor: detalle.clientes,
          calidades: item.items_reparto_detalle.map((d) => ({ id_detalle_carga_calidad: d.id_detalle_carga_calidad, cantidad: d.cantidad, precio_unitario: d.precio_unitario, nombre: d.detalle_carga_calidades.calidades.nombre })),
        }, (_, value) => typeof value === 'bigint' ? String(value) : value));
        guias.push(await tx.guias_operativas.create({ data: {
          id_empresa: op.id_empresa, id_item_reparto: item.id_item_reparto, id_puesto: item.id_puesto,
          numero_guia: `G-${op.id_operacion}-I${item.id_item_reparto}-V${item.guias_operativas.length + 1}`,
          fecha_emision: new Date(), id_repartidor: op.id_repartidor_asignado, estado: 'emitida', cobertura,
        } }));
      }
      if (op.estado === 'en_transito' && guias.some(guia => guia.cobertura)) {
        await tx.operaciones_carga.update({
          where: { id_operacion: op.id_operacion },
          data: { estado: 'repartiendo' },
        });
      }
      return guias;
    }, { timeout: 30_000 });
  }

  private filtrosListado(query: QueryGuiasOperativasDto): Prisma.guias_operativasWhereInput {
    const where: Prisma.guias_operativasWhereInput = {};
    if (query.estado) where.estado = query.estado;
    if (query.id_repartidor) where.id_repartidor = query.id_repartidor;
    if (query.fecha_emision) {
      const start = new Date(query.fecha_emision);
      const end = new Date(query.fecha_emision);
      end.setUTCDate(end.getUTCDate() + 1);
      where.fecha_emision = { gte: start, lt: end };
    }
    return where;
  }

  async findAll(query: QueryGuiasOperativasDto) {
    const where = this.filtrosListado(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [data, total] = await Promise.all([
      this.prisma.scoped.guias_operativas.findMany({
        where,
        include: { usuarios: true, items_reparto: true },
        orderBy: [{ fecha_emision: 'desc' }, { id_guia: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.scoped.guias_operativas.count({ where }),
    ]);
    return { data, total, page, limit } satisfies PaginatedResult<(typeof data)[number]>;
  }

  async resumen(query: QueryGuiasOperativasDto) {
    const grupos = await this.prisma.scoped.guias_operativas.groupBy({
      by: ['estado'], where: this.filtrosListado(query), _count: { _all: true },
    });
    return Object.fromEntries(grupos.map(grupo => [grupo.estado || 'sin_estado', grupo._count._all]));
  }
  async findOne(id: number) {
    const guia = await this.prisma.scoped.guias_operativas.findUnique({
      where: { id_guia: id },
      include: {
        usuarios: true,
        empresas: true,
        items_reparto: {
          include: {
            clientes: true,
            puestos: {
              include: { lugares_operativos: true },
            },
            detalle_carga: {
              include: {
                operaciones_carga: {
                  include: {
                    camiones: true,
                    distritos_operaciones_carga_id_ubigeo_origenTodistritos: true,
                    distritos_operaciones_carga_id_ubigeo_destinoTodistritos: true,
                  },
                },
                clientes: true,        // 👈 emisor
                frutas: true,          // 👈 fruta
                tipos_jaba: true,      // 👈 tipo de jaba
                variedades: true,      // 👈 variedad
              },
            },
            items_reparto_detalle: {
              include: {
                detalle_carga_calidades: {
                  include: { calidades: true },
                },
              },
            },
          },
        },
        entregas: {
          include: { usuarios: true },
        },
      },
    });

    if (!guia) throw new NotFoundException(`Guía ${id} no encontrada`);

    return guia;
  }

  private async modificar(id: number, estado?: string, observaciones?: string) {
    return this.prisma.scoped.$transaction(async (tx) => {
      const ref = await tx.guias_operativas.findUnique({ where: { id_guia: id }, include: { items_reparto: { include: { detalle_carga: true } } } });
      if (!ref) throw new NotFoundException('Guía no encontrada.');
      const operacionId = ref.items_reparto.detalle_carga.id_operacion;
      await tx.$queryRaw`SELECT id_operacion FROM operaciones_carga WHERE id_operacion = ${operacionId} AND id_empresa = ${this.prisma.empresaId} FOR UPDATE`;
      const op = await tx.operaciones_carga.findUniqueOrThrow({ where: { id_operacion: operacionId } });
      const firmaTrasEntrega = op.estado === 'completado' && estado === 'firmada' && observaciones === undefined;
      if (!['en_transito','repartiendo'].includes(op.estado || '') && !firmaTrasEntrega) throw new BadRequestException('La operación no permite cambios documentales.');
      const guia = await tx.guias_operativas.findUniqueOrThrow({ where: { id_guia: id }, include: { entregas: true } });
      if (['anulada','reemplazada'].includes(guia.estado || '')) throw new BadRequestException('Una guía anulada no se puede reabrir.');
      if (estado && !['anulada','observada','firmada'].includes(estado)) throw new BadRequestException('Transición de guía no permitida.');
      if (estado === 'anulada' && guia.entregas.length) throw new BadRequestException('La guía tiene entregas. Conserva el documento y registra una resolución física.');
      if (estado === 'firmada' && !guia.entregas.some((e) => e.firma_recibido)) throw new BadRequestException('Primero registra la firma de recepción.');
      return tx.guias_operativas.update({ where: { id_guia: id }, data: { estado, observaciones } });
    });
  }
  async update(id: number, dto: UpdateGuiaOperativaDto) {
    if (Object.keys(dto).some((key) => key !== 'observaciones')) throw new BadRequestException('La cobertura y cabecera emitidas son inmutables. Anula y vuelve a emitir antes de entregar.');
    return this.modificar(id, undefined, dto.observaciones);
  }
  async remove(id: number) { return this.modificar(id, 'anulada'); }
  async sign(id: number) { return this.modificar(id, 'firmada'); }
  async changeState(id: number, estado: string) { return this.modificar(id, estado); }

  private async validateRelations(dto: any) {
    if (dto.id_repartidor) {
      const exists = await this.prisma.scoped.usuarios.findUnique({
        where: { id_usuario: dto.id_repartidor },
      });
      if (!exists) throw new BadRequestException(`Repartidor ID ${dto.id_repartidor} no existe`);
    }
    if (dto.id_item_reparto) {
      const exists = await this.prisma.scoped.items_reparto.findUnique({
        where: { id_item_reparto: dto.id_item_reparto },
      });
      if (!exists) throw new BadRequestException(`Item reparto ID ${dto.id_item_reparto} no existe`);
    }
  }
}
