// netlify/functions/mensajes.js
const { createClient } = require("@supabase/supabase-js");

// Inicializamos el cliente de Supabase usando las variables de entorno de Netlify
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Función auxiliar para estandarizar las respuestas JSON
function respuesta(statusCode, data) {
  return {
    statusCode,
    headers: { 
      "Content-Type": "application/json",
      // Evita problemas de CORS si pruebas localmente en puertos distintos
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type"
    },
    body: JSON.stringify(data)
  };
}

function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

exports.handler = async function(event, context) {
  // Manejo de peticiones OPTIONS (Preflight de CORS)
  if (event.httpMethod === "OPTIONS") {
    return respuesta(200, { ok: true });
  }

  try {
    // --- MÉTODO GET: LEER DE SUPABASE ---
    if (event.httpMethod === "GET") {
      const { data, error } = await supabase
        .from("mensajes")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        return respuesta(500, { ok: false, error: error.message });
      }

      // Mapeamos created_at a 'fecha' para que el frontend no se rompa
      const mensajesEstandarizados = data.map(m => ({
        id: m.id,
        nombre: m.nombre,
        email: m.email,
        mensaje: m.mensaje,
        fecha: m.created_at
      }));

      return respuesta(200, {
        ok: true,
        data: mensajesEstandarizados
      });
    }

    // --- MÉTODO POST: INSERTAR EN SUPABASE ---
    if (event.httpMethod === "POST") {
      const body = JSON.parse(event.body || "{}");
      const { nombre, email, mensaje } = body;

      // Validaciones robustas en el Backend (Regla de oro de seguridad)
      if (!nombre || !email || !mensaje) {
        return respuesta(400, { ok: false, error: "Nombre, email y mensaje son obligatorios." });
      }

      if (!validarEmail(email)) {
        return respuesta(400, { ok: false, error: "El email no tiene un formato válido." });
      }

      if (mensaje.trim().length < 10) {
        return respuesta(400, { ok: false, error: "El mensaje debe tener al menos 10 caracteres." });
      }

      // Insertar en la tabla de Supabase
      const { data, error } = await supabase
        .from("mensajes")
        .insert([{ 
          nombre: nombre.trim(), 
          email: email.trim(), 
          mensaje: mensaje.trim() 
        }])
        .select()
        .single();

      if (error) {
        return respuesta(500, { ok: false, error: error.message });
      }

      // Devolvemos el registro insertado adaptando la fecha al formato que espera tu HTML
      return respuesta(201, {
        ok: true,
        message: "¡Mensaje guardado con éxito en Supabase!",
        data: {
          id: data.id,
          nombre: data.nombre,
          email: data.email,
          mensaje: data.mensaje,
          fecha: data.created_at
        }
      });
    }

    // Si mandan otro método (PUT, DELETE, etc.)
    return respuesta(405, {
      ok: false,
      error: "Método no permitido. Usa GET o POST."
    });

  } catch (error) {
    console.error("Error en la función mensajes:", error);
    return respuesta(500, {
      ok: false,
      error: "Error interno en el servidor de Netlify Functions."
    });
  }
};
TallerNetlify