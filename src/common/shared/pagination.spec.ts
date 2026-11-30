import { paginate, paginateCollection, paginationParams } from './pagination';
import { ApiResponseInterceptor } from '../interceptors/api-response.interceptor';
import { firstValueFrom, of } from 'rxjs';
describe('Paginaci?n com?n', () => {
 it('usa diez registros por defecto', () => expect(paginationParams()).toEqual({page:1,limit:10,skip:0,take:10}));
 it.each([{page:0},{page:1.5},{limit:0},{limit:101},{limit:'x'},{page:['1']},{page:Number.MAX_SAFE_INTEGER,limit:100}])('rechaza %j', q => expect(()=>paginationParams(q)).toThrow());
 it('cuenta la colecci?n filtrada antes de seleccionar p?gina', () => {
  const filtered = Array.from({length:35},(_,i)=>i).filter(i=>i%2===0);
  expect(paginateCollection(filtered,{page:2,limit:10})).toEqual({data:filtered.slice(10),total:18,page:2,limit:10});
  expect(paginateCollection(filtered,{page:9,limit:10})).toEqual({data:[],total:18,page:9,limit:10});
 });
 it('consulta datos y conteo sin cambiar el contrato',async()=>{
  const find=jest.fn().mockResolvedValue(['a']), count=jest.fn().mockResolvedValue(21);
  expect(await paginate({page:3,limit:10},find,count)).toEqual({data:['a'],total:21,page:3,limit:10});
  expect(find).toHaveBeenCalledWith({skip:20,take:10});expect(count).toHaveBeenCalledTimes(1);
 });
 async function intercept(payload:unknown,method='GET',query={}) {
  const http={getRequest:()=>({method,query}),getResponse:()=>({statusCode:200})};
  return firstValueFrom(new ApiResponseInterceptor().intercept({switchToHttp:()=>http} as any,{handle:()=>of(payload)}));
 }
 it('normaliza todos los GET de colecci?n con metadatos',async()=>{
  const r=await intercept(Array.from({length:21},(_,i)=>i));
  expect(r.data).toHaveLength(10);expect(r.meta).toEqual({total:21,page:1,limit:10});
 });
 it('no pagina dos veces ni modifica respuestas de acciones o detalles',async()=>{
  const paged={data:[20],total:21,page:3,limit:10};
  expect((await intercept(paged,'GET',{page:3})).data).toEqual([20]);
  expect((await intercept([1,2],'PATCH')).meta).toBeNull();
  expect((await intercept({items:[1,2]})).data).toEqual({items:[1,2]});
 });
});
