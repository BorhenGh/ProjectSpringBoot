/**
 * DEMO ONLY: a fake backend so the front can be shown online without the Spring Boot API.
 * Every call to http://localhost:8080/ is answered with fictitious data kept in localStorage.
 * Active only in the "demo" build configuration (environment.demo = true).
 */
import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

const API = 'http://localhost:8080';
const KEY = 'clinique.demo-db.v1';

type Row = Record<string, any>;
interface Table { store: string; id: string; rel?: Record<string, string>; deletePrefix?: boolean; }
/** URL prefix -> table. `rel` = field holding the id of a row of another store (expanded on read). */
const TABLES: Record<string, Table> = {
  Med: { store: 'medecins', id: 'idmedecin', deletePrefix: true },
  patients: { store: 'patients', id: 'idpatient', rel: { chambre: 'chambres' }, deletePrefix: true },
  nurses: { store: 'nurses', id: 'idnurse' },
  pharm: { store: 'pharmaciens', id: 'id' },
  chambres: { store: 'chambres', id: 'idchambre' },
  rdv: { store: 'rdv', id: 'idrendezvous', rel: { medecin: 'medecins', patients: 'patients' } },
  documentsP: { store: 'documents', id: 'idDocuments', rel: { patients: 'patients', rendezVous: 'rdv', medecin: 'medecins' } },
};
const STORE_ID: Record<string, string> = Object.fromEntries(Object.values(TABLES).map((t) => [t.store, t.id]));
const COUNTS: Record<string, string> = {
  '/Med/getnombreMedecin': 'medecins', '/chambres/countRoom': 'chambres', '/rdv/countRendezvous': 'rdv',
  '/nurses/countNurses': 'nurses', '/patients/countPatient': 'patients', '/pharm/countPh': 'pharmaciens',
};

function seed(): Record<string, Row[] | any> {
  return {
    users: [{ id: 1, firstname: 'Admin', lastname: 'Démo', email: 'admin@clinique-demo.tn', password: 'demo1234' }],
    medecins: [
      { idmedecin: 1, nom: 'Dr Amira Ben Salah', prixconsultation: 60, specialite: 'Cardiologie', gradeMedecin: 'Professeur', date_embauche: '2018-09-01', nomUniversite: 'Faculté de médecine de Tunis' },
      { idmedecin: 2, nom: 'Dr Karim Trabelsi', prixconsultation: 45, specialite: 'Pédiatrie', gradeMedecin: 'Spécialiste', date_embauche: '2020-02-15', nomUniversite: 'Faculté de médecine de Sfax' },
      { idmedecin: 3, nom: 'Dr Leila Gharbi', prixconsultation: 50, specialite: 'Dermatologie', gradeMedecin: 'Spécialiste', date_embauche: '2021-06-01', nomUniversite: 'Faculté de médecine de Sousse' },
      { idmedecin: 4, nom: 'Dr Youssef Mansour', prixconsultation: 35, specialite: 'Médecine générale', gradeMedecin: 'Généraliste', date_embauche: '2022-01-10', nomUniversite: 'Faculté de médecine de Monastir' },
    ],
    chambres: [
      { idchambre: 101, nombreDelit: 1 }, { idchambre: 102, nombreDelit: 2 }, { idchambre: 201, nombreDelit: 2 }, { idchambre: 202, nombreDelit: 4 },
    ],
    patients: [
      { idpatient: 1, nomPatient: 'Sami Jebali', telephone: 20000001, numeroCarte: 10000001, numeroCnss: 55000001, dateNaissance: '1984-03-12', lieu_naissance: 'Tunis', chambre: 101 },
      { idpatient: 2, nomPatient: 'Nour Hammami', telephone: 20000002, numeroCarte: 10000002, numeroCnss: 55000002, dateNaissance: '1992-07-25', lieu_naissance: 'Bizerte', chambre: 102 },
      { idpatient: 3, nomPatient: 'Hedi Chaabane', telephone: 20000003, numeroCarte: 10000003, numeroCnss: 55000003, dateNaissance: '1958-11-02', lieu_naissance: 'Nabeul', chambre: 201 },
      { idpatient: 4, nomPatient: 'Rania Ayari', telephone: 20000004, numeroCarte: 10000004, numeroCnss: 55000004, dateNaissance: '2015-05-18', lieu_naissance: 'Sousse', chambre: 202 },
      { idpatient: 5, nomPatient: 'Mehdi Kefi', telephone: 20000005, numeroCarte: 10000005, numeroCnss: 55000005, dateNaissance: '1977-01-30', lieu_naissance: 'Sfax', chambre: 202 },
    ],
    nurses: [
      { idnurse: 1, nomNurse: 'Salma Riahi', age: 29, telephone: 21000001, dateRecrutement: '2021-03-01', salaire: 1450, nomUniversite: 'ISSTS Tunis', nurseGrade: 'Infirmière principale' },
      { idnurse: 2, nomNurse: 'Anis Ferchichi', age: 34, telephone: 21000002, dateRecrutement: '2019-10-15', salaire: 1600, nomUniversite: 'ISSTS Sfax', nurseGrade: 'Infirmier major' },
      { idnurse: 3, nomNurse: 'Ines Mejri', age: 25, telephone: 21000003, dateRecrutement: '2024-01-08', salaire: 1250, nomUniversite: 'ISSTS Sousse', nurseGrade: 'Infirmière' },
    ],
    pharmaciens: [
      { id: 1, nomPh: 'Walid Saidi', age: 41, telephone: 22000001, dateRecrutement: '2017-05-02', salaire: 2300, nomUniversite: 'Faculté de pharmacie de Monastir' },
      { id: 2, nomPh: 'Asma Bouazizi', age: 31, telephone: 22000002, dateRecrutement: '2022-09-12', salaire: 1900, nomUniversite: 'Faculté de pharmacie de Monastir' },
    ],
    rdv: [
      { idrendezvous: 1, dateRdv: '2026-12-14', remarque: 'Contrôle tension', medecin: 1, patients: 1 },
      { idrendezvous: 2, dateRdv: '2026-12-15', remarque: 'Vaccin de rappel', medecin: 2, patients: 4 },
      { idrendezvous: 3, dateRdv: '2026-12-16', remarque: 'Eczéma, suivi', medecin: 3, patients: 2 },
      { idrendezvous: 4, dateRdv: '2026-12-17', remarque: 'Bilan annuel', medecin: 4, patients: 5 },
      { idrendezvous: 5, dateRdv: '2026-12-18', remarque: 'Échographie cardiaque', medecin: 1, patients: 3 },
    ],
    documents: [
      { idDocuments: 1, type_maladie: 'Hypertension', startdate: '2026-09-02', etat_maladie: 'Stable', patients: 1, rendezVous: 1, medecin: 1 },
      { idDocuments: 2, type_maladie: 'Eczéma', startdate: '2026-11-20', etat_maladie: 'En traitement', patients: 2, rendezVous: 3, medecin: 3 },
    ],
    nextId: 1000,
  };
}
function load(): any {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
  const db = seed(); save(db); return db;
}
function save(db: any): void { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ } }

const ok = (body: unknown, status = 200) => of(new HttpResponse({ status, body })).pipe(delay(200));
const fail = (status: number, message: string, url: string) =>
  throwError(() => new HttpErrorResponse({ status, url, error: message })).pipe(delay(200));

/** Store relations as ids, whatever the form sent (id, numeric string or nested object). */
function normalize(t: Table, body: Row): Row {
  const row: Row = { ...body };
  for (const [field, store] of Object.entries(t.rel ?? {})) {
    const v = row[field];
    row[field] = v && typeof v === 'object' ? v[STORE_ID[store]] : v === '' || v == null ? null : +v;
  }
  return row;
}
/** Replace relation ids by the related rows, as the Spring API does. */
function expand(db: any, t: Table, row: Row, depth = 0): Row {
  const out: Row = { ...row };
  for (const [field, store] of Object.entries(t.rel ?? {})) {
    const target = (db[store] as Row[]).find((r) => r[STORE_ID[store]] === row[field]);
    const targetTable = Object.values(TABLES).find((x) => x.store === store)!;
    out[field] = target ? (depth < 1 ? expand(db, targetTable, target, depth + 1) : target) : null;
  }
  return out;
}

@Injectable()
export class DemoBackendInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!environment.demo || !req.url.trim().startsWith(API)) return next.handle(req);
    const path = req.url.trim().slice(API.length).replace(/\/{2,}/g, '/').split('?')[0];
    const db = load();
    const m = req.method;
    let match: RegExpMatchArray | null;

    // ---- auth
    if (path === '/api/auth/loginn' && m === 'POST') {
      const u = (db.users as Row[]).find((x) => x['email'].toLowerCase() === String(req.body?.email ?? '').toLowerCase());
      if (!u || u['password'] !== req.body?.password) return fail(403, 'Email ou mot de passe incorrect.', req.url);
      const { password: _p, ...user } = u;
      return ok(user);
    }
    if (path === '/api/auth/registerr' && m === 'POST') {
      if ((db.users as Row[]).some((x) => x['email'].toLowerCase() === String(req.body?.email ?? '').toLowerCase())) return fail(409, 'Cet email existe déjà.', req.url);
      const u = { ...req.body, id: db.nextId++ };
      db.users.push(u); save(db);
      const { password: _p, ...user } = u;
      return ok(user, 201);
    }

    // ---- counters and stats
    if (COUNTS[path] && m === 'GET') return ok((db[COUNTS[path]] as Row[]).length);
    if ((match = path.match(/^\/rdv\/getNbrRendezVousMedecin\/(\d+)$/))) {
      return ok((db.rdv as Row[]).filter((r) => r['medecin'] === +match![1]).length);
    }
    if ((match = path.match(/^\/rdv\/getRevenuMedecin\/(\d+)\/([^/]*)\/([^/]*)$/))) {
      const doc = (db.medecins as Row[]).find((d) => d['idmedecin'] === +match![1]);
      const start = new Date(decodeURIComponent(match[2])).getTime();
      const end = new Date(decodeURIComponent(match[3])).getTime();
      const n = (db.rdv as Row[]).filter((r) => {
        if (r['medecin'] !== +match![1]) return false;
        const d = new Date(r['dateRdv']).getTime();
        return (isNaN(start) || d >= start) && (isNaN(end) || d <= end);
      }).length;
      return ok(n * (doc?.['prixconsultation'] ?? 0));
    }

    // ---- generic CRUD
    const [, prefix, ...rest] = path.split('/');
    const t = TABLES[prefix];
    if (t) {
      const rows = db[t.store] as Row[];
      const tail = rest.join('/');
      if (/^all$/i.test(tail) && m === 'GET') return ok(rows.map((r) => expand(db, t, r)));
      if (tail === 'create' && m === 'POST') {
        const row = normalize(t, req.body ?? {});
        if (!row[t.id] || rows.some((r) => r[t.id] === +row[t.id])) row[t.id] = db.nextId++; else row[t.id] = +row[t.id];
        rows.push(row); save(db);
        return ok(expand(db, t, row), 201);
      }
      const idText = (match = tail.match(/^(?:delete\/)?(\d+)$/)) ? match[1] : null;
      if (idText) {
        const i = rows.findIndex((r) => r[t.id] === +idText);
        if (i < 0) return fail(404, 'Élément introuvable.', req.url);
        if (m === 'GET') return ok(expand(db, t, rows[i]));
        if (m === 'PUT') { rows[i] = { ...rows[i], ...normalize(t, req.body ?? {}), [t.id]: rows[i][t.id] }; save(db); return ok(expand(db, t, rows[i])); }
        if (m === 'DELETE') { rows.splice(i, 1); save(db); return ok({ message: 'Supprimé (démo).' }); }
      }
    }
    return fail(404, `Route de démo inconnue : ${m} ${path}`, req.url);
  }
}
