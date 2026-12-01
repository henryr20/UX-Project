package es.polyforge;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

final class SesionActiva {
    static final Duration INACTIVIDAD = Duration.ofMinutes(5);
    private static final SecureRandom ALEATORIO = new SecureRandom();

    final long usuarioId;
    final String token;
    private Instant ultimaActividad;
    private boolean revocada;

    SesionActiva(long usuarioId, Instant ahora) {
        this.usuarioId = usuarioId;
        byte[] bytes = new byte[32];
        ALEATORIO.nextBytes(bytes);
        token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        ultimaActividad = ahora;
    }

    synchronized boolean validar(String presentado, Instant ahora) {
        if (tiempoRestante(presentado, ahora).isZero()) return false;
        if (ahora.isAfter(ultimaActividad)) ultimaActividad = ahora;
        return true;
    }

    synchronized Duration tiempoRestante(String presentado, Instant ahora) {
        var restante = Duration.between(ahora, ultimaActividad.plus(INACTIVIDAD));
        if (revocada || restante.isZero() || restante.isNegative()) {
            revocada = true;
            return Duration.ZERO;
        }
        if (presentado == null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8),
                presentado.getBytes(StandardCharsets.UTF_8))) {
            return Duration.ZERO;
        }
        return restante;
    }

    synchronized void revocar() {
        revocada = true;
    }
}
