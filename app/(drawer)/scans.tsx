import PcEvidencePicker from "@/app/components/ui/PcEvidencePicker";
import React from "react";

/**
 * Escaneos: las capturas de los PCs de monitoreo, sin pasar por un reporte.
 *
 * El escaneo de cada hora no termina en un reporte, termina en un mensaje al
 * cliente. Obligar al agente a abrir "Agregar Reporte" solo para llegar a las
 * fotos dejaba borradores a medias y le costaba varios toques de mas en la
 * tarea que mas veces repite en el turno.
 */
export default function ScansScreen() {
  return <PcEvidencePicker mode="gallery" />;
}
