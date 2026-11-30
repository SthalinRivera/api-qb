import { paginate } from '../../common/shared/pagination';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { CreateCategoriaDto } from './dto/create-categoria.dto';
import { UpdateCategoriaDto } from './dto/update-categoria.dto';
import { ReorderCategoriasDto } from './dto/reorder-categorias.dto';

@Injectable()
export class CategoriasService {
    constructor(private readonly prisma: PrismaService) {}

    async create(dto: CreateCategoriaDto) {
        return this.prisma.scoped.categorias.create({
            data: {
                nombre: dto.nombre,
                descripcion: dto.descripcion,
                icono_web: dto.icono_web,
                icono_mobil: dto.icono_mobil,
                orden: dto.orden ?? 0,
                estado: dto.estado ?? true,
            },
        });
    }

    async findAll(estado?: boolean, query: ListQueryDto = new ListQueryDto()) {
        const where: any = {};
        if (estado !== undefined) where.estado = estado;
        if (query.buscar) where.nombre = { contains: query.buscar, mode: 'insensitive' };
    return paginate(query, range => this.prisma.scoped.categorias.findMany({
      ...range,
            where,
            orderBy: [{ orden: 'asc' }, { id_categoria: 'asc' }],
            include: { modulos: { orderBy: { orden: 'asc' } } },
        }), () => this.prisma.scoped.categorias.count({ where }));
    }

    async findOne(id: number) {
        const cat = await this.prisma.scoped.categorias.findUnique({
            where: { id_categoria: BigInt(id) },
            include: { modulos: { orderBy: { orden: 'asc' } } },
        });
        if (!cat) throw new NotFoundException(`Categoría con ID ${id} no encontrada`);
        return cat;
    }

    async update(id: number, dto: UpdateCategoriaDto) {
        try {
            return await this.prisma.scoped.categorias.update({
                where: { id_categoria: BigInt(id) },
                data: {
                    nombre: dto.nombre,
                    descripcion: dto.descripcion,
                    icono_web: dto.icono_web,
                    icono_mobil: dto.icono_mobil,
                    orden: dto.orden,
                    estado: dto.estado,
                },
            });
        } catch (error: any) {
            if (error.code === 'P2025') throw new NotFoundException(`Categoría con ID ${id} no encontrada`);
            throw error;
        }
    }

    async changeState(id: number, estado: boolean) {
        return this.update(id, { estado });
    }

    async reorder(dto: ReorderCategoriasDto) {
        const operations = dto.items.map((item) =>
            this.prisma.scoped.categorias.update({
                where: { id_categoria: BigInt(item.id_categoria) },
                data: { orden: item.orden },
            }),
        );
        await this.prisma.scoped.$transaction(operations);
        return this.prisma.scoped.categorias.findMany({ orderBy: [{ orden: 'asc' }, { id_categoria: 'asc' }], include: { modulos: { orderBy: { orden: 'asc' } } } });
    }

    async remove(id: number) {
        try {
            await this.prisma.scoped.categorias.delete({
                where: { id_categoria: BigInt(id) },
            });
            return { message: 'Categoría eliminada' };
        } catch (error: any) {
            if (error.code === 'P2025') throw new NotFoundException(`Categoría con ID ${id} no encontrada`);
            throw error;
        }
    }
}
