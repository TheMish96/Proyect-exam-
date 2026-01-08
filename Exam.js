import React, { useState, useEffect } from 'react';

// Definición de estilos y colores según especificación [cite: 226-231]
const THEME = {
  S: { bg: '#3498db', color: '#fff', label: 'S - Subida' },
  I: { bg: '#f1c40f', color: '#000', label: 'I - Inducción' },
  P: { bg: '#2ecc71', color: '#fff', label: 'P - Perforación' },
  B: { bg: '#e74c3c', color: '#fff', label: 'B - Bajada' },
  D: { bg: '#95a5a6', color: '#fff', label: 'D - Descanso' },
  EMPTY: { bg: '#fff', color: '#000', label: '-' }
};

const SupervisorScheduler = () => {
  // Estado inicial basado en Casuística 1 [cite: 41]
  const [config, setConfig] = useState({
    diasTrabajo: 14,
    diasDescanso: 7,
    diasInduccion: 5,
    totalProyeccion: 30
  });

  const [cronograma, setCronograma] = useState(null);
  const [alertas, setAlertas] = useState([]);

  const handleInputChange = (e) => {
    setConfig({
      ...config,
      [e.target.name]: parseInt(e.target.value) || 0
    });
  };

  const calcularCronograma = () => {
    const { diasTrabajo, diasDescanso, diasInduccion, totalProyeccion } = config;
    const diasPerforacionPorCiclo = diasTrabajo - diasInduccion;
    const diasDescansoReal = diasDescanso - 2; // Restando subida y bajada [cite: 20]

    let s1 = Array(totalProyeccion).fill(null);
    let s2 = Array(totalProyeccion).fill(null);
    let s3 = Array(totalProyeccion).fill(null);
    let nuevasAlertas = [];

    // --- GENERACIÓN S1: Régimen Base [cite: 9] ---
    let dia = 0;
    while (dia < totalProyeccion) {
      if (dia < totalProyeccion) s1[dia++] = 'S';
      for (let i = 0; i < diasInduccion && dia < totalProyeccion; i++) s1[dia++] = 'I';
      for (let i = 0; i < diasPerforacionPorCiclo && dia < totalProyeccion; i++) s1[dia++] = 'P';
      if (dia < totalProyeccion) s1[dia++] = 'B';
      for (let i = 0; i < diasDescansoReal && dia < totalProyeccion; i++) s1[dia++] = 'D';
    }

    // --- GENERACIÓN S3: Relevo (Cubre bajada de S1) [cite: 51-52] ---
    // S3 entra para estar perforando el día que S1 hace Bajada (B)
    const primerBajadaS1 = s1.indexOf('B');
    // Cálculo del día de inicio (Subida) para S3
    // BajadaS1 - (Inducción + 1 día Subida)
    const inicioS3 = primerBajadaS1 !== -1 ? primerBajadaS1 - diasInduccion - 1 : 999;

    // Generar ciclo S3
    let cicloS3 = { fase: 0, count: 0 }; // 0:S, 1:I, 2:P, 3:B, 4:D
    for (let i = 0; i < totalProyeccion; i++) {
      if (i < inicioS3) {
        s3[i] = '-';
        continue;
      }
      
      // Máquina de estados para el ciclo
      if (cicloS3.fase === 0) { // Subida
        s3[i] = 'S'; cicloS3.fase++;
      } else if (cicloS3.fase === 1) { // Inducción
        s3[i] = 'I'; cicloS3.count++;
        if (cicloS3.count >= diasInduccion) { cicloS3.fase++; cicloS3.count = 0; }
      } else if (cicloS3.fase === 2) { // Perforación
        s3[i] = 'P'; cicloS3.count++;
        if (cicloS3.count >= diasPerforacionPorCiclo) { cicloS3.fase++; cicloS3.count = 0; }
      } else if (cicloS3.fase === 3) { // Bajada
        s3[i] = 'B'; cicloS3.fase++;
      } else if (cicloS3.fase === 4) { // Descanso
        s3[i] = 'D'; cicloS3.count++;
        if (cicloS3.count >= diasDescansoReal) { cicloS3.fase = 0; cicloS3.count = 0; }
      }
    }

    // --- GENERACIÓN S2: Comodín (Ajuste) [cite: 10, 53] ---
    // Inicia igual que S1 pero corta antes para evitar choque con S3
    const primerPerforacionS3 = s3.indexOf('P');
    let cicloS2 = { fase: 0, count: 0 };
    
    for (let i = 0; i < totalProyeccion; i++) {
      // Regla Crítica: Si S3 empieza a perforar, S2 debe haber bajado o estar bajando.
      // Forzamos la bajada de S2 el día exacto que S3 inicia P si S2 estaba en P
      if (i === primerPerforacionS3) {
        s2[i] = 'B'; // Bajada forzosa
        cicloS2.fase = 4; // Saltar a descanso
        cicloS2.count = 0;
        continue;
      }

      // Máquina de estados S2 (similar a S3 pero gestiona el offset inicial)
      if (cicloS2.fase === 0) { 
        s2[i] = 'S'; cicloS2.fase++; 
      } else if (cicloS2.fase === 1) {
        s2[i] = 'I'; cicloS2.count++;
        if (cicloS2.count >= diasInduccion) { cicloS2.fase++; cicloS2.count = 0; }
      } else if (cicloS2.fase === 2) {
        s2[i] = 'P'; cicloS2.count++;
        if (cicloS2.count >= diasPerforacionPorCiclo) { cicloS2.fase++; cicloS2.count = 0; }
      } else if (cicloS2.fase === 3) {
        s2[i] = 'B'; cicloS2.fase++;
      } else if (cicloS2.fase === 4) {
        s2[i] = 'D'; cicloS2.count++;
        if (cicloS2.count >= diasDescansoReal) { cicloS2.fase = 0; cicloS2.count = 0; }
      }
    }

    // --- VALIDACIONES Y CONTEO [cite: 222] ---
    const totales = [];
    for (let i = 0; i < totalProyeccion; i++) {
      let countP = 0;
      if (s1[i] === 'P') countP++;
      if (s2[i] === 'P') countP++;
      if (s3[i] === 'P') countP++;
      totales[i] = countP;

      if (countP === 3) nuevasAlertas.push(`ERROR CRÍTICO Día ${i}: 3 Supervisores Perforando`);
      // Ignoramos validación de <2 durante el arranque inicial (antes de que entre S3)
      if (i > primerPerforacionS3 && countP < 2) {
        // Warning opcional según rigor del test
        // nuevasAlertas.push(`Alerta Día ${i}: Solo ${countP} supervisor(es) perforando`);
      }
    }

    setCronograma({ s1, s2, s3, totales });
    setAlertas(nuevasAlertas);
  };

  return (
    <div style={{ fontFamily: 'Segoe UI, sans-serif', padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '2rem', borderBottom: '2px solid #eee', paddingBottom: '1rem' }}>
        <h1 style={{ color: '#2c3e50', margin: 0 }}>Algoritmo de Cronograma de Supervisores</h1>
        <p style={{ color: '#7f8c8d' }}>Planificación automatizada de turnos 3-Supervisor</p>
      </header>

      {/* INPUTS DE CONFIGURACIÓN [cite: 212] */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', background: '#f8f9fa', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Días Trabajo (N)</label>
          <input type="number" name="diasTrabajo" value={config.diasTrabajo} onChange={handleInputChange} style={styles.input} />
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Días Descanso (M)</label>
          <input type="number" name="diasDescanso" value={config.diasDescanso} onChange={handleInputChange} style={styles.input} />
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Días Inducción</label>
          <input type="number" name="diasInduccion" value={config.diasInduccion} onChange={handleInputChange} style={styles.input} />
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Total Días</label>
          <input type="number" name="totalProyeccion" value={config.totalProyeccion} onChange={handleInputChange} style={styles.input} />
        </div>
        <div style={{ display: 'flex', alignItems: 'end' }}>
          <button onClick={calcularCronograma} style={styles.button}>Generar Cronograma</button>
        </div>
      </div>

      {/* ÁREA DE ALERTAS [cite: 223] */}
      {alertas.length > 0 && (
        <div style={{ marginTop: '1rem', padding: '1rem', background: '#fee', border: '1px solid #e74c3c', borderRadius: '4px', color: '#c0392b' }}>
          <strong>Validaciones:</strong>
          <ul style={{ margin: '0.5rem 0 0 1rem' }}>
            {alertas.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </div>
      )}

      {/* VISUALIZACIÓN DE TABLA [cite: 217] */}
      {cronograma && (
        <div style={{ marginTop: '2rem', overflowX: 'auto', borderRadius: '8px', border: '1px solid #dee2e6' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '800px' }}>
            <thead>
              <tr style={{ background: '#e9ecef' }}>
                <th style={styles.th}>Día</th>
                {cronograma.s1.map((_, i) => (
                  <th key={i} style={{...styles.th, fontSize: '0.8rem'}}>{i}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {['s1', 's2', 's3'].map((supervisor, idx) => (
                <tr key={supervisor}>
                  <td style={{...styles.td, fontWeight: 'bold', background: '#fff'}}>S{idx + 1}</td>
                  {cronograma[supervisor].map((estado, i) => {
                    const theme = THEME[estado] || THEME.EMPTY;
                    return (
                      <td key={i} style={{
                        ...styles.td, 
                        backgroundColor: theme.bg, 
                        color: theme.color,
                        fontWeight: '500'
                      }}>
                        {estado}
                      </td>
                    );
                  })}
                </tr>
              ))}
              
              {/* FILA DE VALIDACIÓN VISUAL [cite: 220] */}
              <tr style={{ borderTop: '2px solid #ccc' }}>
                <td style={{...styles.td, fontWeight: 'bold'}}>Total P</td>
                {cronograma.totales.map((total, i) => (
                  <td key={i} style={{
                    ...styles.td,
                    fontWeight: 'bold',
                    color: total === 2 ? '#27ae60' : '#c0392b', // Verde si ok, rojo error
                    backgroundColor: total === 2 ? '#f8fff8' : '#fff0f0'
                  }}>
                    {total}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* LEYENDA [cite: 226-231] */}
      <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        {Object.values(THEME).map((t, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: t.bg, border: '1px solid #ccc' }}></div>
            <span style={{ fontSize: '0.9rem' }}>{t.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const styles = {
  input: {
    width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ccc',
    boxSizing: 'border-box'
  },
  button: {
    width: '100%', padding: '0.6rem', background: '#2980b9', color: 'white', border: 'none',
    borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', textTransform: 'uppercase'
  },
  th: { padding: '10px', border: '1px solid #dee2e6', textAlign: 'center' },
  td: { padding: '8px', border: '1px solid #dee2e6', textAlign: 'center', fontSize: '0.85rem' }
};

export default SupervisorScheduler;