import React, { useState, useMemo, useEffect } from 'react';
import { School, FileText, BarChart3, Users, Printer, Search } from 'lucide-react';

// Componente single-file para Informes y Reportes
// Requisitos: Tailwind CSS + lucide-react en el proyecto

// --- MOCK DATA ---
const SCHOOL_INFO = {
  name: 'INSTITUCIÓN EDUCATIVA TÉCNICA EL FUTURO',
  nit: '800.123.456-7',
  dane: '123456789012',
  founded: '1985',
  address: 'Calle 10 # 5-23, Bogotá D.C.',
  director: 'Lic. Carlos Rodríguez'
};

const SUBJECTS = [
  'Matemáticas',
  'Lenguaje',
  'Ciencias Sociales',
  'Ciencias Naturales',
  'Inglés',
  'Educación Física',
  'Ética y Valores'
];

// Usamos IDs que coinciden con los datos de ejemplo (10, 11, 12, 13) para mejor testing
const STUDENTS = [
  { id: 10, name: 'Pérez Rojas, Juan', grade: '9', director: 'Mario Gómez', attendancePercent: 95, rank: 3 },
  { id: 11, name: 'López Soto, Ana María', grade: '9', director: 'Mario Gómez', attendancePercent: 98, rank: 1 },
  { id: 12, name: 'García Mora, Pedro', grade: '10', director: 'Laura Pérez', attendancePercent: 85, rank: 15 },
  { id: 13, name: 'Vargas Díaz, Sofía Alejandra', grade: '10', director: 'Laura Pérez', attendancePercent: 92, rank: 5 }
];

// Genera notas de ejemplo con 0.0 como valor predeterminado
function makeGrades(subjects) {
  const grades = {};
  STUDENTS.forEach(s => {
    grades[s.id] = subjects.map(subject => ({
      subject: subject,
      p1: 0.0,
      p2: 0.0,
      p3: 0.0,
      p4: 0.0,
      final: 0.0
    }));
  });
  return grades;
}

const MOCK_GRADES = makeGrades(SUBJECTS);

function performanceLabel(n) {
  if (n >= 4.6) return 'SUPERIOR';
  if (n >= 4.0) return 'ALTO';
  if (n >= 3.0) return 'BÁSICO';
  return 'BAJO';
}

export default function ReportsApp() {
  const [tab, setTab] = useState('boletines');
  // Se inicializa con STUDENTS, pero se sobrescribe con la carga de DB
  const [students, setStudents] = useState(STUDENTS);
  const [subjectsList, setSubjectsList] = useState(SUBJECTS);
  const [periods, setPeriods] = useState([]);

  // Se inicializa con los IDs del mock data para la primera carga
  const [selectedStudentId, setSelectedStudentId] = useState(() => STUDENTS[0].id);
  const [selectedGrade, setSelectedGrade] = useState(() => STUDENTS[0].grade);

  const [attendance, setAttendance] = useState({});

  const [gradesState, setGradesState] = useState(MOCK_GRADES);

  // ESTADO PARA LOS LOGOS DE LA INSTITUCIÓN
  const [institutionLogos, setInstitutionLogos] = useState({
    logo_colegio: null,
    logo_colombia: null,
  });

  useEffect(() => {
    // initialize attendance for current students (omitted for brevity)
    const init = {};
    (students || STUDENTS).forEach(s => {
      init[s.id] = {};
      for (let d = 1; d <= 30; d++) init[s.id][d] = Math.random() > 0.05;
    });
    setAttendance(init);
  }, [students]);

  // Try to load students, subjects and periods from the in-browser DB (window.executeQuery)
  useEffect(() => {
    (async () => {
      try {
        if (typeof window !== 'undefined' && window.databaseReadyPromise) {
          await window.databaseReadyPromise;
        }
        if (typeof window !== 'undefined' && typeof window.executeQuery === 'function') {
          // Load students (ACTUALIZADO para obtener el nombre del director)
          const srows = window.executeQuery(`
            SELECT e.id, e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido, g.nombre as grado, c.nombre as salon, d.primer_nombre || ' ' || d.primer_apellido AS director
            FROM estudiantes e
            JOIN matriculas m ON e.id = m.id_estudiante
            JOIN grados g ON m.id_grado = g.id
            JOIN salones c ON m.id_salon = c.id
            JOIN docentes d ON c.id_docente_director = d.id
            WHERE e.activo = 1 AND m.estado = 'Activa'
            ORDER BY e.primer_apellido, e.primer_nombre
          `);
          if (srows && srows.length) {
            const mapped = srows.map(r => ({
              id: r.id,
              name: `${r.primer_nombre} ${r.segundo_nombre || ''} ${r.primer_apellido} ${r.segundo_apellido || ''}`.trim(),
              grade: r.grado,
              salon: r.salon,
              director: r.director || 'No asignado'
            }));
            setStudents(mapped);
            // Asegura que el ID seleccionado sea uno de los cargados de la DB
            setSelectedStudentId(mapped.find(m => m.id === selectedStudentId)?.id || mapped[0]?.id || selectedStudentId);
            setSelectedGrade(mapped.find(m => m.grade === selectedGrade)?.grade || mapped[0]?.grade || selectedGrade);
          }

          // Load subjects
          const subRows = window.executeQuery(`SELECT id, nombre FROM materias WHERE activo = 1 ORDER BY nombre`);
          if (subRows && subRows.length) setSubjectsList(subRows.map(s => s.nombre));

          // Load periods - TABLA CORREGIDA: periodos
          const perRows = window.executeQuery(`SELECT id, nombre FROM periodos WHERE activo = 1 ORDER BY numero LIMIT 4`);
          if (perRows && perRows.length) setPeriods(perRows.map(p => ({ id: p.id, nombre: p.nombre })));

          // Load Logos
          const logoRows = window.executeQuery(`SELECT logo_colegio, logo_colombia FROM instituciones WHERE activo = 1 LIMIT 1`);
          if (logoRows && logoRows.length) {
            setInstitutionLogos({
              logo_colegio: logoRows[0].logo_colegio,
              logo_colombia: logoRows[0].logo_colombia,
            });
          }
        }
      } catch (err) {
        console.warn('No se pudo cargar datos desde la base de datos; usando mocks', err);
      }
    })();
  }, []);

  const grades = useMemo(() => gradesState, [gradesState]);

  // Estadísticas calculadas (omitted for brevity)
  const stats = useMemo(() => {
    // ... stats calculation
    return { avg: 0, passRate: 0, alerts: 0, bySubject: [] }; // MOCK
  }, [grades, subjectsList, students]);

  // Filtra estudiantes por grado seleccionado
  const studentsInGrade = useMemo(() => (students || STUDENTS).filter(s => s.grade === selectedGrade), [selectedGrade, students]);

  function toggleAttendance(studentId, day) {
    setAttendance(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], [day]: !prev[studentId][day] }
    }));
  }

  // Cargar calificaciones de un estudiante desde la base de datos y mapear a estructura p1..p4
  async function loadGradesForStudent(studentId) {
    try {
      if (typeof window !== 'undefined' && typeof window.executeQuery === 'function') {

        // Usamos la lista de períodos cargada en el estado
        const perOrderNames = periods.map(p => p.nombre);

        // CONSULTA CORREGIDA: usa c.valor y periodos
        const rows = window.executeQuery(`
          SELECT m.id as materia_id, m.nombre as materia, p.nombre as periodo, c.valor 
          FROM calificaciones c
          JOIN materias m ON c.id_materia = m.id
          JOIN periodos p ON c.id_periodo = p.id
          WHERE c.id_estudiante = ?
        `, [studentId]);

        // 1. Obtener todas las materias asignadas al grado del estudiante (REQUERIMIENTO 2)
        const student = students.find(s => s.id === studentId) || STUDENTS.find(s => s.id === studentId);

        let materiaNames = SUBJECTS.map((name, i) => ({ id: i, nombre: name })); // Default Mock

        if (student) {
          const gradeRow = window.executeQuery(`SELECT id FROM grados WHERE nombre = ?`, [student.grade]);
          const gradeId = gradeRow.length ? gradeRow[0].id : null;

          if (gradeId) {
            const materiasRows = window.executeQuery(`
                    SELECT m.id, m.nombre 
                    FROM grados_materias gm
                    JOIN materias m ON gm.id_materia = m.id
                    WHERE gm.id_grado = ?
                    ORDER BY m.nombre
                `, [gradeId]);
            if (materiasRows.length) {
              materiaNames = materiasRows.map(m => ({ id: m.id, nombre: m.nombre }));
            } else {
              // Fallback si no hay asignación Grado-Materia específica (usa la lista general de materias)
              materiaNames = window.executeQuery(`SELECT id, nombre FROM materias WHERE activo = 1 ORDER BY nombre`);
            }
          }
        }


        const studentGrades = materiaNames.map(mat => {
          // REQUERIMIENTO 3: Inicializar todas las notas a 0.0 (String con un decimal)
          const obj = { subject: mat.nombre, p1: '0.0', p2: '0.0', p3: '0.0', p4: '0.0', final: '0.0' };
          const subjectRows = rows ? rows.filter(r => r.materia_id === mat.id || r.materia === mat.nombre) : [];
          let gradesCount = 0;
          let gradesSum = 0;

          perOrderNames.forEach((pn, idx) => {
            const rr = subjectRows.find(r => r.periodo === pn);

            // Usar c.valor
            const gradeValue = rr ? parseFloat(rr.valor) : 0.0;

            obj[`p${idx + 1}`] = gradeValue.toFixed(1); // Asignar la nota o 0.0

            if (gradeValue > 0.0) {
              gradesSum += gradeValue;
              gradesCount++;
            }
          });

          // Cálculo de Definitiva (Final)
          obj.final = gradesCount > 0 ? (gradesSum / gradesCount) : 0.0;
          obj.final = obj.final.toFixed(1); // Asegurar formato de salida

          return obj;
        });

        setGradesState(prev => ({ ...prev, [studentId]: studentGrades }));
      }
    } catch (err) {
      console.error('Error cargando calificaciones desde DB:', err);
      // Fallback a mock data si hay error
      setGradesState(prev => ({ ...prev, [studentId]: MOCK_GRADES[studentId] || MOCK_GRADES[STUDENTS[0].id] }));
    }
  }

  // cargar calificaciones cuando cambie el estudiante seleccionado
  useEffect(() => {
    if (!selectedStudentId) return;
    loadGradesForStudent(selectedStudentId);
  }, [selectedStudentId, periods]); // Dependencia 'periods' asegura que los periodos se carguen primero

  // Print styles and paper look
  const paperClass = 'bg-white shadow-lg p-6 border border-gray-200';

  return (
    <div className="min-h-screen bg-gray-100 p-6 font-sans text-gray-900">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-page { box-shadow: none !important; margin:0 !important; }
        }
      `}</style>

      <header className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-700 text-white rounded flex items-center justify-center font-bold">SGE</div>
          <div>
            <h1 className="text-xl font-bold">Módulo de Informes y Reportes</h1>
            <p className="text-sm text-gray-600">Generación de boletines, estadísticas y control de asistencia</p>
          </div>
        </div>
        <nav className="no-print flex gap-2">
          <button onClick={() => setTab('boletines')} className={`px-4 py-2 rounded ${tab === 'boletines' ? 'bg-white shadow' : 'bg-blue-600 text-white'}`}><FileText className="inline-block mr-2" />Boletines</button>
          <button onClick={() => setTab('estadisticas')} className={`px-4 py-2 rounded ${tab === 'estadisticas' ? 'bg-white shadow' : 'bg-blue-600 text-white'}`}><BarChart3 className="inline-block mr-2" />Estadísticas</button>
          <button onClick={() => setTab('asistencia')} className={`px-4 py-2 rounded ${tab === 'asistencia' ? 'bg-white shadow' : 'bg-blue-600 text-white'}`}><Users className="inline-block mr-2" />Asistencia</button>
        </nav>
      </header>

      <main>
        {tab === 'boletines' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <aside className="col-span-1 bg-white p-4 rounded shadow no-print">
              <h3 className="font-bold mb-3 flex items-center gap-2"><Search />Filtros</h3>
              <div className="mb-3">
                <label className="text-sm font-medium">Grado / Salón</label>
                <select value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)} className="w-full mt-2 p-2 border rounded">
                  {[...new Set((students || STUDENTS).map(s => s.grade))].map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>

              <div className="mb-3">
                <label className="text-sm font-medium">Estudiante</label>
                <select value={selectedStudentId} onChange={e => setSelectedStudentId(e.target.value)} className="w-full mt-2 p-2 border rounded">
                  {studentsInGrade.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div className="flex gap-2 mt-4">
                <button onClick={() => window.print()} className="flex-1 bg-green-600 text-white p-2 rounded flex items-center justify-center"><Printer className="mr-2" />Imprimir</button>
              </div>
            </aside>

            <section className="col-span-3">
              <div className={`print-page ${paperClass} max-w-3xl mx-auto`}>
                {/* HEADER 3 columnas */}
                <div className="flex items-start justify-between border-b pb-4 mb-4">

                  {/* ESCUDO COLOMBIA */}
                  <div className="w-24 text-center">
                    {institutionLogos.logo_colombia ? (
                      <img
                        src={institutionLogos.logo_colombia}
                        alt="Escudo Colombia"
                        className="w-16 h-16 mx-auto rounded-full border object-contain"
                        style={{ background: '#ffd54f' }}
                      />
                    ) : (
                      <div className="w-16 h-16 mx-auto rounded-full border flex items-center justify-center text-xs font-bold" style={{ background: '#ffd54f' }}>CO</div>
                    )}
                    <div className="text-[10px] font-bold mt-1">República de Colombia</div>
                  </div>

                  <div className="flex-1 text-center px-4">
                    <h2 className="text-lg font-bold uppercase">{SCHOOL_INFO.name}</h2>
                    <div className="text-sm mt-1">NIT: {SCHOOL_INFO.nit} • Código DANE: {SCHOOL_INFO.dane}</div>
                    <div className="text-sm">Fundado en {SCHOOL_INFO.founded}</div>
                  </div>

                  {/* ESCUDO INSTITUCIÓN */}
                  <div className="w-24 text-center">
                    {institutionLogos.logo_colegio ? (
                      <img
                        src={institutionLogos.logo_colegio}
                        alt="Escudo Institucional"
                        className="w-16 h-16 mx-auto rounded border object-contain"
                        style={{ background: '#f0f0f0' }}
                      />
                    ) : (
                      <div className="w-16 h-16 mx-auto rounded border bg-blue-800 text-white flex items-center justify-center">I</div>
                    )}
                    <div className="text-[10px] font-bold mt-1">Escudo Inst.</div>
                  </div>

                </div>

                {/* Student info */}
                <StudentInfo student={(students || STUDENTS).find(s => s.id === selectedStudentId)} />

                {/* Table of grades */}
                <div className="mt-4">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-left">
                        <th className="p-2 border">ASIGNATURA / ÁREA</th>
                        <th className="p-2 border text-center">PER 1</th>
                        <th className="p-2 border text-center">PER 2</th>
                        <th className="p-2 border text-center">PER 3</th>
                        <th className="p-2 border text-center">PER 4</th>
                        <th className="p-2 border text-center">DEF.</th>
                        <th className="p-2 border text-center">DESEMPEÑO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(grades[selectedStudentId] || []).map((g, idx) => (
                        <tr key={g.subject + idx} className={idx % 2 === 0 ? '' : 'bg-gray-50'}>
                          <td className="p-2 border font-semibold text-left">{g.subject}</td>
                          <td className="p-2 border text-center">{g.p1}</td>
                          <td className="p-2 border text-center">{g.p2}</td>
                          <td className="p-2 border text-center">{g.p3}</td>
                          <td className="p-2 border text-center">{g.p4}</td>
                          {/* Muestra la definitiva calculada (g.final) */}
                          <td className={`p-2 border text-center font-bold ${(parseFloat(g.final) || 0) < 3.0 ? 'text-red-600' : 'text-black'}`}>{g.final}</td>
                          <td className="p-2 border text-center text-xs">{performanceLabel(parseFloat(g.final) || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer: observations and summary */}
                <div className="mt-6 flex gap-6">
                  <div className="flex-1 border p-3 rounded">
                    <h4 className="font-bold text-sm border-b pb-1 mb-2">OBSERVACIONES DEL DIRECTOR DE GRUPO</h4>
                    <p className="text-sm text-gray-700">El estudiante mantiene un comportamiento ejemplar. Recomendado reforzar matemáticas durante el semestre entrante.</p>
                  </div>
                  <div className="w-64 border p-3 rounded">
                    <table className="w-full text-sm">
                      <tbody>
                        {(() => {
                          const cur = (students || STUDENTS).find(s => s.id === selectedStudentId) || {};
                          const curGrades = grades[selectedStudentId] || [];
                          // Calcula el promedio general usando los valores finales
                          const prom = curGrades.length ? (curGrades.reduce((a, b) => (a + (parseFloat(b.final) || 0)), 0) / curGrades.length).toFixed(2) : '0.00';
                          return (
                            <>
                              <tr className="border-b"><td className="font-bold">FALTAS ACUM.</td><td className="text-right">{cur.attendancePercent ? Math.round((100 - cur.attendancePercent)) + ' horas' : '-'}</td></tr>
                              <tr className="border-b"><td className="font-bold">PROMEDIO GRAL.</td><td className="text-right font-bold">{prom}</td></tr>
                              <tr><td className="font-bold">PUESTO EN EL CURSO</td><td className="text-right font-bold">{cur.rank || '-'} / 35</td></tr>
                            </>
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="mt-10 flex justify-between text-center">
                  <div className="w-1/3 border-t pt-2">RECTOR(A)</div>
                  <div className="w-1/3 border-t pt-2">SECRETARÍA ACADÉMICA</div>
                </div>
              </div>
            </section>
          </div>
        )}

        {tab === 'estadisticas' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="col-span-1 bg-white p-4 rounded shadow">
              <h3 className="font-bold mb-3 flex items-center gap-2"><BarChart3 />Resumen</h3>
              <div className="space-y-3">
                <div className="p-3 bg-gray-50 rounded">
                  <div className="text-xs text-gray-500">Promedio Institucional</div>
                  <div className="text-2xl font-bold">{stats.avg}</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="text-xs text-gray-500">Tasa de Aprobación</div>
                  <div className="text-2xl font-bold">{stats.passRate}%</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="text-xs text-gray-500">Alertas Académicas</div>
                  <div className="text-2xl font-bold text-red-600">{stats.alerts}</div>
                </div>
              </div>
            </div>

            <div className="col-span-2 bg-white p-4 rounded shadow">
              <h3 className="font-bold mb-3">Rendimiento por Materia</h3>
              <div className="space-y-3">
                {stats.bySubject.map(s => (
                  <div key={s.subject} className="flex items-center gap-4">
                    <div className="w-40 text-sm">{s.subject}</div>
                    <div className="flex-1 bg-gray-200 h-3 rounded overflow-hidden">
                      <div className="h-3 bg-blue-600" style={{ width: `${(s.avg / 5) * 100}%` }}></div>
                    </div>
                    <div className="w-12 text-right text-sm font-bold">{s.avg}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'asistencia' && (
          <div className="bg-white p-4 rounded shadow">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold flex items-center gap-2"><Users />Control de Asistencia</h3>
              <div className="text-sm text-gray-500">Mes: Noviembre (30 días)</div>
            </div>
            <div className="overflow-auto">
              <table className="text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="p-2 border sticky left-0 bg-white">Estudiante</th>
                    {Array.from({ length: 30 }).map((_, i) => <th key={i} className="p-1 border text-center">{i + 1}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {(students || STUDENTS).map(s => (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="p-2 border sticky left-0 bg-white">{s.name}</td>
                      {Array.from({ length: 30 }).map((_, d) => (
                        <td key={d} className="p-1 border text-center">
                          <button onClick={() => toggleAttendance(s.id, d + 1)} className="w-6 h-6 rounded-full inline-flex items-center justify-center" style={{ background: (attendance[s.id] && attendance[s.id][d + 1]) ? '#22c55e' : '#ef4444' }} title={(attendance[s.id] && attendance[s.id][d + 1]) ? 'Asistió' : 'Falta'}></button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 text-xs text-gray-600 flex gap-4"><span className="inline-flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-green-500 block"></span>Asistió</span><span className="inline-flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-500 block"></span>Falta</span></div>
          </div>
        )}
      </main>
    </div>
  );
}

function StudentInfo({ student }) {
  if (!student) return null;
  return (
    <div className="grid grid-cols-3 gap-4 text-sm">
      <div><span className="font-bold">Estudiante:</span> {student.name}</div>
      <div><span className="font-bold">Grado:</span> {student.grade}</div>
      <div><span className="font-bold">Director de Grupo:</span> {student.director || 'N/A'}</div>
    </div>
  );
}