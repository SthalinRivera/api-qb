# Contrato de listados

Los GET que devuelven una colecci?n aceptan page (entero >= 1) y limit (entero de 1 a 100). Los valores predeterminados son page=1 y limit=10. Los filtros se aplican antes del conteo y del recorte de p?gina; una p?gina fuera del rango devuelve data vac?o y conserva total.

El servicio y el cliente frontend consumen { data, total, page, limit }. Se conserva el sobre HTTP existente: { success, statusCode, message, data, meta: { total, page, limit }, errors }. fetchWithAuth reconstruye el contrato paginado. Los objetos de detalle, res?menes con estructura propia y respuestas de escritura conservan su estructura.

Los listados principales usan paginate con el mismo where para findMany y count. Las colecciones derivadas, cat?logos de referencia y relaciones que devuelven arrays se normalizan mediante el interceptor despu?s de que el servicio aplica sus filtros. Estos casos todav?a materializan la colecci?n en memoria antes de recortarla.

Frontend: usePaginatedResource consulta p?ginas de servidor y reinicia a la primera al cambiar filtros o tama?o. PaginationControls comparte total, navegaci?n y tama?os 10/20/50/100. fetchAllWithAuth recorre p?ginas para selectores, exportaciones y colecciones que necesitan res?menes completos. Estas ?ltimas usan useCollectionPagination despu?s del filtro para mostrar diez filas sin alterar totales ni ?ndices de ordenamiento.

No usar la longitud de una p?gina como total ni filtrar ?nicamente las filas de una p?gina. Todo nuevo DTO de listado debe extender PaginationQueryDto.
