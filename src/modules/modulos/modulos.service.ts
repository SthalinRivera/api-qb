import { paginate } from '../../common/shared/pagination';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { CreateModuloDto } from './dto/create-modulo.dto';
import { UpdateModuloDto } from './dto/update-modulo.dto';
import { ReorderModulosDto } from './dto/reorder-modulos.dto';

@Injectable()
export class ModulosService {
    constructor(private readonly prisma: PrismaService) {}

    async create(dto: CreateModuloDto) {
        return this.prisma.scoped.modulos.create({
            data: {
                nombre: dto.nombre,
                ruta: dto.ruta,
                id_categoria: BigInt(dto.id_categoria),
                orden: dto.orden ?? 0,
                estado: dto.estado ?? true,
            },
            include: { categorias: true },
        });
    }

    async findAll(estado?: boolean, query: ListQueryDto = new ListQueryDto()) {
        const where: any = {};
        if (estado !== undefined) where.estado = estado;
        if (query.buscar) where.nombre = { contains: query.buscar, mode: 'insensitive' };
    return paginate(query, range => this.prisma.scoped.modulos.findMany({
      ...range,
            where,
            orderBy: [{ id_categoria: 'asc' }, { orden: 'asc' }, { id_modulo: 'asc' }],
            include: { categorias: true },
        }), () => this.prisma.scoped.modulos.count({ where }));
    }

    async findByCategoria(idCategoria: number) {
        return this.prisma.scoped.modulos.findMany({
            where: { id_categoria: BigInt(idCategoria), estado: true },
            orderBy: { orden: 'asc' },
        });
    }

    async reorder(dto: ReorderModulosDto) {
        const operations = dto.items.map((item) =>
            this.prisma.scoped.modulos.update({
                where: { id_modulo: BigInt(item.id_modulo) },
                data: { orden: item.orden },
            }),
        );
        await this.prisma.scoped.$transaction(operations);
        return this.prisma.scoped.modulos.findMany({ orderBy: [{ id_categoria: 'asc' }, { orden: 'asc' }, { id_modulo: 'asc' }], include: { categorias: true } });
    }

    async findOne(id: number) {
        const modulo = await this.prisma.scoped.modulos.findUnique({
            where: { id_modulo: BigInt(id) },
            include: { categorias: true },
        });
        if (!modulo) throw new NotFoundException(`Módulo con ID ${id} no encontrado`);
        return modulo;
    }

    async update(id: number, dto: UpdateModuloDto) {
        try {
            return await this.prisma.scoped.modulos.update({
                where: { id_modulo: BigInt(id) },
                data: {
                    nombre: dto.nombre,
                    ruta: dto.ruta,
                    id_categoria: dto.id_categoria ? BigInt(dto.id_categoria) : undefined,
                    orden: dto.orden,
                    estado: dto.estado,
                },
                include: { categorias: true },
            });
        } catch (error: any) {
            if (error.code === 'P2025') throw new NotFoundException(`Módulo con ID ${id} no encontrado`);
            throw error;
        }
    }

    async changeState(id: number, estado: boolean) {
        return this.update(id, { estado });
    }

    async remove(id: number) {
        try {
            await this.prisma.scoped.modulos.delete({
                where: { id_modulo: BigInt(id) },
            });
            return { message: 'Módulo eliminado' };
        } catch (error: any) {
            if (error.code === 'P2025') throw new NotFoundException(`Módulo con ID ${id} no encontrado`);
            throw error;
        }
    }
}
