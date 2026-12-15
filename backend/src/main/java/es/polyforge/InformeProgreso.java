package es.polyforge;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Service
class InformeProgreso {
    private static final int LECCIONES_POR_CURSO = 3;
    private static final List<Curso> CURSOS = List.of(
        new Curso("modelado", "Modelado 3D desde cero"),
        new Curso("texturas", "Primeras texturas"),
        new Curso("iluminacion", "Iluminación básica")
    );
    private final RestClient jsreport;
    private final String plantilla;

    InformeProgreso(@Value("${polyforge.jsreport.url:http://127.0.0.1:5488}") String url) {
        var peticiones = new SimpleClientHttpRequestFactory();
        peticiones.setConnectTimeout(Duration.ofSeconds(2));
        peticiones.setReadTimeout(Duration.ofSeconds(20));
        jsreport = RestClient.builder().baseUrl(url).requestFactory(peticiones).build();
        try {
            plantilla = new ClassPathResource("informes/progreso.html")
                .getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer la plantilla del informe de progreso", e);
        }
    }

    ResponseEntity<byte[]> descargar(String formato, Set<String> completadas) {
        var filas = CURSOS.stream().map(curso -> curso.resumir(completadas)).toList();
        return switch (formato) {
            case "pdf" -> archivo(formato, MediaType.APPLICATION_PDF, generarPdf(filas));
            case "csv" -> archivo(formato, MediaType.parseMediaType("text/csv;charset=UTF-8"), generarCsv(filas));
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        };
    }

    private byte[] generarPdf(List<Fila> filas) {
        int completadas = filas.stream().mapToInt(Fila::completadas).sum();
        int total = filas.stream().mapToInt(Fila::total).sum();
        var datos = Map.of("cursos", filas, "completadas", completadas, "total", total,
            "porcentaje", porcentaje(completadas, total));

        try {
            var pdf = jsreport.post().uri("/api/report")
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_PDF)
                .body(Map.of("template", Map.of(
                    "content", plantilla,
                    "engine", "handlebars",
                    "recipe", "chrome-pdf",
                    "chrome", Map.of("format", "A4", "printBackground", true)
                ), "data", datos))
                .retrieve().toEntity(byte[].class);
            var tipo = pdf.getHeaders().getContentType();
            if (tipo == null || !MediaType.APPLICATION_PDF.isCompatibleWith(tipo) || !pdf.hasBody()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "jsreport no devolvió un PDF");
            }
            return pdf.getBody();
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo generar el PDF con jsreport", e);
        }
    }

    private byte[] generarCsv(List<Fila> filas) {
        String csv = "\uFEFFCurso;Lecciones completadas;Total de lecciones;Progreso (%)\r\n"
            + filas.stream()
                .map(fila -> "%s;%d;%d;%d\r\n".formatted(
                    fila.nombre(), fila.completadas(), fila.total(), fila.porcentaje()))
                .collect(Collectors.joining());
        return csv.getBytes(StandardCharsets.UTF_8);
    }

    private ResponseEntity<byte[]> archivo(String formato, MediaType tipo, byte[] contenido) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(tipo)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"progreso-polyforge." + formato + "\"")
            .body(contenido);
    }

    private static int porcentaje(int completadas, int total) {
        return Math.round(completadas * 100f / total);
    }

    private record Curso(String id, String nombre) {
        Fila resumir(Set<String> completadas) {
            int hechas = (int) IntStream.rangeClosed(1, LECCIONES_POR_CURSO)
                .filter(numero -> completadas.contains(id + "-" + numero)).count();
            return new Fila(nombre, hechas, LECCIONES_POR_CURSO, porcentaje(hechas, LECCIONES_POR_CURSO));
        }
    }

    record Fila(String nombre, int completadas, int total, int porcentaje) {}
}
