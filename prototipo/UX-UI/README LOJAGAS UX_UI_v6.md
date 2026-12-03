# UX/UI en LOJAGAS

La intervención de ingeniería UX/UI en LOJAGAS tuvo como objetivo transformar los requisitos de la plataforma de analítica geográfica comercial y operativa en una interfaz orientada a tareas como consultar la cobertura territorial, analizar ventas y comparar oportunidades de expansión. El trabajo incluyó la revisión de 18 casos de uso, la organización de seis módulos, el levantamiento de la identidad visual y el diseño de recorridos según el perfil de usuario.

Los hallazgos de la auditoría del prototipo v5 guiaron la reconstrucción de v6, con énfasis en simplificar la navegación y los filtros. Las comprobaciones funcionales y de adaptación documentan el comportamiento del prototipo en los escenarios evaluados. La evaluación de usabilidad con usuarios representativos queda pendiente.

Para consultar la demostración del prototipo, se debe descargar el archivo HTML desde GitHub y abrirlo en el navegador. **[Prototipo v6 de Loja y Zamora Chinchipe](https://github.com/Jeank935/Velo/blob/50b01951e4ceeaeaaba4655021fc4b18596046a4/prototipo/LOJAGAS_Prototipo_v6_Loja_Zamora.html)**.

## Del levantamiento a la validación

1. **Requisitos y perfiles.** Se revisaron el mapa de capacidades y los 18 casos de uso del equipo para identificar la tarea de cada perfil, la información necesaria y el resultado que debía poder consultar. Por ejemplo, una jefatura comercial debe poder seleccionar un territorio, interpretar el mapa y revisar la cobertura.
2. **Arquitectura de información.** La evolución desde el prototipo de alta fidelidad hasta v3 permitió organizar el trabajo en seis módulos independientes y una pantalla de inicio. Se adoptó la navegación lateral para mantener los módulos a la vista, el mapa como pieza central del análisis territorial y tarjetas, gráficos o tablas según la necesidad de resumir, comparar o consultar información detallada.
3. **Levantamiento visual y diseño v5.** Se extrajeron los colores del CSS y se inventariaron el logotipo, la iconografía y los componentes existentes. Se documentó la aplicación del mismo logotipo SVG en la barra lateral y la pantalla de acceso, así como el uso de la tipografía Inter para distinguir títulos, cifras y etiquetas. Se unificaron los patrones de filtros, botones, tarjetas y estados para que fueran reconocibles entre pantallas. [Informe de identidad visual v5](https://github.com/Jeank935/Velo/blob/50b01951e4ceeaeaaba4655021fc4b18596046a4/documentos/LOJAGAS_Informe_Identidad_Visual_Design_System_v5.docx).
4. **Auditoría v5 y reconstrucción v6.** La auditoría identificó que las pestañas con códigos CU condicionaban los filtros y las capas, y que los avisos interrumpían operaciones repetitivas. La reconstrucción trasladó las funciones a controles específicos de cada módulo, conservó la provincia y el cantón como contexto compartido y agrupó las opciones secundarias en «Más filtros». El acceso de demostración pasó a abrirse bajo demanda y el menú se adaptó al perfil.
5. **Verificación.** La validación original de v6 reportó **14/14 comprobaciones automatizadas** con Playwright en Chromium y **28 comprobaciones de adaptación** en siete vistas y cuatro resoluciones.

### Paleta aplicada en la interfaz

```mermaid
flowchart LR
    accTitle: Paleta de LOJAGAS v6
    accDescr: Cinco muestras de color con su código hexadecimal y su nombre en la tabla siguiente.
    azul["#1E3264"] ~~~ cian["#009DC0"] ~~~ ambar["#F4A713"] ~~~ fondo["#F5F7FB"] ~~~ texto["#19263E"]
    style azul fill:#1E3264,stroke:#1E3264,color:#FFFFFF
    style cian fill:#009DC0,stroke:#00738C,color:#0C1935
    style ambar fill:#F4A713,stroke:#81590D,color:#19263E
    style fondo fill:#F5F7FB,stroke:#67768A,color:#19263E
    style texto fill:#19263E,stroke:#19263E,color:#FFFFFF
```

| Color | Función |
| --- | --- |
| Azul `#1E3264` | Base visual de la navegación y la marca. |
| Cian `#009DC0` y ámbar `#F4A713` | Acentos en controles, destacados y categorías del mapa. |
| Fondo `#F5F7FB` y texto `#19263E` | Superficie de trabajo y lectura principal. |

La leyenda combina color y forma para distinguir clientes (círculos), distribuidores (rombos) y competidores (cuadrados). La revisión de contraste en v5 señaló que cian y ámbar sobre blanco requerían ajustes para texto normal.

## Recorrido de demostración del prototipo

El recorrido comienza con **«Inicia sesión demo»** → **Administración del Sistema** → **«Entrar a demo sin credenciales»**. En **Inteligencia territorial** se selecciona Loja y se consulta la cobertura. A continuación, se accede a **Analítica geoespacial** para verificar que la provincia seleccionada se conserva y explorar las capas del mapa.

<details>
<summary>Funciones de los demás módulos del prototipo</summary>

- **Información comercial y Toma de decisiones** muestran consultas de ventas, clientes y distribuidores, y comparación de oportunidades con ponderaciones.
- **Integración y calidad y Experiencia y acceso** muestran sincronización simulada, revisión de registros, preferencias y navegación por perfil.

</details>

<details>
<summary>Comprobación de la corrección de «Más filtros»</summary>

1. En **Inteligencia territorial**, se abre **«Más filtros»**.
2. Se cambia el **«Período de muestra»** y se verifica que el panel permanezca abierto.

Durante la validación original de v6, el panel se cerraba al cambiar una selección. Se corrigió el defecto y se repitió la batería automatizada.

</details>

**Trazabilidad.** Los 18 casos de uso siguen en la documentación. La integración con Odoo figura como CU-4.1 en los diagramas y CU-1.1 en el mapa de v5. La equivalencia está identificada y queda pendiente acordar la numeración oficial. [Diagrama de integración con Odoo](https://github.com/Jeank935/Velo/blob/50b01951e4ceeaeaaba4655021fc4b18596046a4/diagramas/secuencia/M4/C4.1.svg).

## Normas y alcance

> [!NOTE]
> **Normas ISO de referencia en LOJAGAS v6**
>
> - **ISO 9241-210 y 9241-110** — diseño centrado en las personas y principios de interacción. Orientaron la navegación por tareas y los filtros contextuales.
> - **ISO 9241-11 e ISO/IEC 25019** — usabilidad y calidad en uso. Sirven de base para medir eficacia, eficiencia y satisfacción con usuarios.
> - **ISO/IEC 40500 (WCAG 2.2)** — accesibilidad web. Guio las mejoras de foco, teclado y contraste.
> - **ISO/IEC 25010** — calidad del producto. Sirvió de referencia para las comprobaciones funcionales.
> - **ISO/IEC/IEEE 29148** — ingeniería de requisitos. Sirvió de referencia para vincular los casos de uso con las funciones del prototipo.

El prototipo usa datos sintéticos y simula el acceso por perfiles y la sincronización con Odoo. Queda por medir con usuarios el éxito de las tareas, el tiempo, los errores y la satisfacción. También están pendientes la auditoría integral de accesibilidad y la validación de producción.
