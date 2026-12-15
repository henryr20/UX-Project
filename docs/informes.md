# Informe de progreso

En **Cursos**, con la sesión iniciada, puedes descargar el progreso guardado en cada curso en PDF o CSV.

## Puesta en marcha

El CSV funciona con el backend habitual. Para el PDF, instala [jsreport](https://www.jsreport.net/on-prem) en una carpeta aparte y arráncalo en el mismo equipo que Spring Boot.

```powershell
npm install -g @jsreport/jsreport-cli
mkdir jsreport-polyforge
cd jsreport-polyforge
jsreport init
jsreport configure
jsreport start
```

En la configuración local usa el puerto 5488 y limita el servicio a la interfaz de bucle local. Spring Boot usa `http://127.0.0.1:5488` por defecto. Si cambias el puerto, define `POLYFORGE_JSREPORT_URL` antes de arrancar el backend.

## Cómo se genera

Angular solicita el archivo a `/api/informes/progreso/pdf` o `/api/informes/progreso/csv`. Spring Boot recupera las lecciones completadas del usuario de la sesión y calcula los totales por curso. Para el PDF envía esos datos y la plantilla `backend/src/main/resources/informes/progreso.html` a jsreport, que interpreta Handlebars y genera el PDF con Chrome. Las barras del gráfico usan el porcentaje calculado para cada curso. Spring Boot genera el CSV directamente a partir de las mismas filas.
