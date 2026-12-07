package es.polyforge;

import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CodigoVerificacionService {
    private final Codigos codigos;
    private final Usuarios usuarios;

    CodigoVerificacionService(Codigos codigos, Usuarios usuarios) {
        this.codigos = codigos;
        this.usuarios = usuarios;
    }

    @Transactional
    Long crear(Long usuarioId, String hash, Instant expira) {
        Usuario usuario = usuarios.buscarParaActualizar(usuarioId)
                .orElseThrow(() -> new IllegalArgumentException("El usuario no existe"));
        if (hash == null || hash.isBlank()) {
            throw new IllegalArgumentException("El hash es obligatorio");
        }

        CodigoVerificacion codigo = new CodigoVerificacion();
        codigo.usuario = usuario;
        codigo.hash = hash;
        codigo.expira = Objects.requireNonNull(expira, "La caducidad es obligatoria");
        return codigos.save(codigo).id;
    }

    @Transactional(readOnly = true)
    Optional<CodigoVerificacion> consultar(Long id) {
        return codigos.findById(id);
    }

    @Transactional
    boolean actualizarEstado(Long id, int intentos, boolean usado) {
        if (intentos < 0) {
            throw new IllegalArgumentException("Los intentos no pueden ser negativos");
        }

        return codigos.findById(id).map(codigo -> {
            codigo.intentos = intentos;
            codigo.usado = usado;
            return true;
        }).orElse(false);
    }

    @Transactional
    void eliminar(Long id) {
        codigos.deleteById(id);
    }
}
