import { z } from 'zod';
import { birth, tick, administer, safeError } from './engine';
import { Store, entry, decode, type Row } from './store';
import { configured, equalSecret, rateLimit, sameOrigin, session, sessionCookie } from './auth';
import { boundedJson, type Env } from './provider';
import { exportBackup, exportManifest, exportPage, restoreBackup } from './backup';
import {runCycle,scheduledRun,startExperiment,stopExperiment,experimentInfo,birthPreflight,confirmedBirth,diagnoseGemini} from './operations';
import {isFrozen,restoreLocked,beginExport,exportSegment,sealExport,cancelExport,beginRestore,uploadRestoreSegment,applyRestore} from './segmented-backup';
import {runToolTest} from './tool-tests';
import {coordinate}from'./coordination';
import { aiOverview, saveAiConfig } from './ai/admin';
import { atlas, beyond, highlights, logbook, recordVisit, visitorsToday, forgetInsights, trajectory } from './insights';
import { integrity } from './integrity';
import { personality } from './personality';
import { activeAt, eventsBetween } from '../shared/events';
import { search as knowledgeSearch, openDocument, readFeed, sourceIds, feedIds } from './knowledge';
export const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'cache-control': 'no-store' } });
const kinds = [
  'nascimento',
  'memoria',
  'intencao',
  'atividade',
  'pesquisa',
  'diario',
  'conversa',
  'identidade',
  'interesse',
  'projeto',
  'artefato',
  'habitat',
  'recurso',
  'conceito',
  'relacao',
  'comportamento',
  'erro',
  'erro_ferramenta',
  'interrupcao',
  'administracao',
  'recuperacao',
  'checkpoint',
  'personalidade',
  'conhecimento',
  'ambiente',
  'experimento',
  'habilidade',
  'procedimento',
  'jardim',
  'musica',
];
export async function api(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url),
    path = url.pathname;
  if (request.method === 'POST' && !sameOrigin(request, env))
    return json({ error: 'origem_nao_autorizada' }, 403);
  if (path === '/api/session' && request.method === 'GET')
    return json({ authenticated: await session(env, request), configured: configured(env), publicObservation: env.PUBLIC_OBSERVATION === 'true' });
  if (path === '/api/login' && request.method === 'POST') {
    if (!configured(env))
      return json(
        {
          error:
            'Configure OBSERVER_SECRET e SESSION_SECRET como secrets de pelo menos 32 caracteres.',
        },
        503,
      );
    // Global and per-IP caps. IP is hashed; never persisted in plaintext.
    const hash = [
      ...new Uint8Array(
        await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(request.headers.get('cf-connecting-ip') ?? 'local'),
        ),
      ),
    ]
      .slice(0, 16)
      .map((n) => n.toString(16))
      .join('');
    if (
      !(await rateLimit(env, 'login:' + hash, 5, 900000)) ||
      !(await rateLimit(env, 'login:global', 30, 900000))
    )
      return json({ error: 'Muitas tentativas. Aguarde 15 minutos.' }, 429);
    const body = z
      .object({ secret: z.string().max(256) })
      .parse(await boundedJson(request as unknown as Response, 1024));
    if (!(await equalSecret(body.secret, env.OBSERVER_SECRET!)))
      return json({ error: 'Credencial incorreta.' }, 401);
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        'set-cookie': await sessionCookie(env),
        'content-type': 'application/json',
        'cache-control': 'no-store',
      },
    });
  }
  const authenticated = await session(env, request);
  // Public observatory: anyone may read and leave rate-limited messages; administration,
  // backups, birth and engine controls always require the responsible observer.
  if (!authenticated && !isPublicRoute(env, request.method, path)) return json({ error: 'autenticacao_necessaria' }, 401);
  if(path.startsWith('/api/backup/')){
    let target=env;if(url.searchParams.get('target')==='recovery'){if(env.ENVIRONMENT_ID!=='homologation'||!env.RESTORE_DB)return json({error:'recuperacao_nao_autorizada'},403);target={...env,DB:env.RESTORE_DB};}
    if(request.method==='GET'&&path==='/api/backup/inspect'){const repo=new Store(target.DB);return json({state:await repo.state(),counts:(await target.DB.prepare('SELECT kind,COUNT(*) AS n FROM records GROUP BY kind').all()).results,usage:await repo.usage(),storage:await target.DB.prepare('SELECT * FROM storage_meter').first()});}
    if(request.method!=='POST')return json({error:'metodo_nao_permitido'},405);
    const body=await boundedJson(request as unknown as Response,200000) as Record<string,unknown>;
    if(path==='/api/backup/begin')return json(await beginExport(target));
    if(path==='/api/backup/page'){const b=z.object({id:z.string().uuid(),table:z.string(),after:z.number().int().nonnegative()}).parse(body);return json(await exportSegment(target,b.id,b.table,b.after));}
    if(path==='/api/backup/seal')return json(await sealExport(target,z.string().uuid().parse(body.id)));
    if(path==='/api/backup/cancel'){await cancelExport(target,z.string().uuid().parse(body.id));return json({cancelled:true});}
    if(path==='/api/backup/restore/begin')return json(await beginRestore(target,body));
    if(path==='/api/backup/restore/page')return json(await uploadRestoreSegment(target,body));
    if(path==='/api/backup/restore/apply'){const applied=await applyRestore(target,z.string().uuid().parse(body.id));forgetInsights(target);return json(applied);}
    return json({error:'rota_inexistente'},404);
  }
  if(request.method==='POST'&&path!=='/api/logout'&&await isFrozen(env))return json({error:'backup_ou_restauracao_em_andamento'},409);
  // A restore in progress must never expose a partially imported history.
  if(request.method==='GET'&&await restoreLocked(env)){if(path==='/api/state')return json({state:null,recent:[],usage:[],pending:[],restoring:true,ready:false,birthEnabled:false,environmentId:env.ENVIRONMENT_ID??env.ENVIRONMENT,environment:env.ENVIRONMENT});return json({error:'restauracao_em_andamento'},409);}
  const store = new Store(env.DB);
  if (request.method === 'GET') {
    if (path === '/api/state') {
      const [state, recent, usage, pending] = await Promise.all([
        store.state(),
        store.recent(24),
        store.usage(),
        env.DB.prepare(
          'SELECT id,content,at,author FROM inbox WHERE consumed=0 ORDER BY at DESC LIMIT 24',
        ).all(),
      ]);
      // Works shown in the house (exposed on objects, or the composition being played): their real
      // content, so frames and easels show what she actually made (never a placeholder image).
      const ids = [...new Set((state?.objects ?? []).map((o) => o.artifactId).filter((x): x is string => !!x))];
      if (state?.activity.kind === 'tocar') {
        const played = await env.DB.prepare("SELECT data FROM records WHERE kind='musica' ORDER BY seq DESC LIMIT 1").first<{ data: string }>();
        const id = played ? (JSON.parse(played.data) as { artifactId?: string }).artifactId : undefined;
        if (id) ids.push(id);
      }
      const works: Record<string, { title: string; artifact: unknown; version: number; realAt: number }> = {};
      if (ids.length) {
        const rows = await env.DB.prepare(`SELECT entity_id, content, data, real_at FROM records WHERE kind='artefato' AND entity_id IN (${ids.map(() => '?').join(',')}) ORDER BY seq DESC LIMIT 40`).bind(...ids).all<{ entity_id: string; content: string; data: string; real_at: number }>();
        for (const r of rows.results) if (!works[r.entity_id]) { const d = JSON.parse(r.data) as { artifact: unknown; version?: number }; works[r.entity_id] = { title: r.content, artifact: d.artifact, version: d.version ?? 1, realAt: r.real_at }; }
      }
      return json({
        state,
        recent,
        usage,
        works,
        pending: pending.results,
        ready: !!env.GEMINI_API_KEY && env.FREE_TIER_CONFIRMED === 'true'&&env.BIRTH_ENABLED!=='false',
        birthEnabled:env.BIRTH_ENABLED==='true',
        environmentId:env.ENVIRONMENT_ID??env.ENVIRONMENT,
        environment: env.ENVIRONMENT,
      });
    }
    if (path === '/api/highlights') return json({ ...(await highlights(env)), visitors: await visitorsToday(env) });
    if (path === '/api/trajectory') return json(await trajectory(env));
    if (path === '/api/atlas') return json(await atlas(env));
    if (path === '/api/beyond') return json(await beyond(env));
    if (path === '/api/personality') return json(await personality(env));
    if (path === '/api/integrity') return json(await integrity(env, Number(url.searchParams.get('hours')) || 24));
    if (path === '/api/world') {
      // World events of the last virtual day (computed, nothing stored), and which ones she perceived.
      const st = await store.state();
      const vm = st ? (st.paused ? st.virtualMinutes : st.virtualMinutes + ((Date.now() - st.updatedAt) / 60000) * st.multiplier) : 0;
      const perceived = new Set((await store.latest('ambiente', 60)).map((r) => String(r.data.eventId)));
      return json({ now: activeAt(vm), recent: eventsBetween(vm - 1440, vm).map((e) => ({ ...e, perceived: perceived.has(e.id) })) });
    }
    if (path === '/api/logbook') return json(await logbook(env, Math.min(14, Math.max(1, Number(url.searchParams.get('days')) || 7))));
    if (path === '/api/records') {
      const kind = url.searchParams.get('kind') ?? 'memoria';
      if (!kinds.includes(kind) && kind !== 'todos')
        return json({ error: 'categoria_invalida' }, 400);
      const after = Math.max(0, Number(url.searchParams.get('after')) || 0);
      const search = (url.searchParams.get('q') ?? '').slice(0, 200);
      let records;
      if (search) records = await store.memories(search, Date.now(), 40);
      else if (url.searchParams.get('latest') === 'true') {
        const before = after || Number.MAX_SAFE_INTEGER;
        const condition =
          kind === 'personalidade'
            ? "kind IN ('identidade','comportamento')"
            : kind === 'conhecimento'
              ? "kind IN ('conceito','relacao')"
              : 'kind=?';
        const statement = env.DB.prepare(
          `SELECT * FROM records WHERE seq IN (SELECT MAX(seq) FROM records WHERE ${condition} GROUP BY entity_id) AND seq<? ORDER BY seq DESC LIMIT 80`,
        );
        records = (
          await (
            condition === 'kind=?' ? statement.bind(kind, before) : statement.bind(before)
          ).all<Row>()
        ).results.map(decode);
      } else if (['todos', 'personalidade', 'conhecimento'].includes(kind)) {
        // Timeline groups (27/11): find what matters without walking through routine; "todos" stays complete.
        const groups: Record<string, string[]> = { descobertas: ['pesquisa', 'leitura', 'conceito', 'relacao'], obras: ['artefato'], projetos: ['projeto'], experimentos: ['experimento'], aprendizados: ['habilidade', 'procedimento', 'memoria'], identidade: ['identidade', 'comportamento', 'interesse'], habitat: ['habitat', 'jardim', 'recurso', 'musica'], ambiente: ['ambiente'], interacoes: ['conversa'], reflexoes: ['diario'], tecnicos: ['intencao', 'erro', 'erro_ferramenta', 'interrupcao', 'atividade', 'atividade_concluida', 'atividade_interrompida', 'percepcao', 'administracao', 'recuperacao', 'corpo'] };
        const group = groups[url.searchParams.get('group') ?? ''];
        const condition = group && kind === 'todos'
          ? ` AND kind IN (${group.map((k) => "'" + k + "'").join(',')})`
          : kind === 'personalidade'
            ? " AND kind IN ('identidade','comportamento')"
            : kind === 'conhecimento'
              ? " AND kind IN ('conceito','relacao')"
              : '';
        records = (
          await env.DB.prepare(
            'SELECT * FROM records WHERE seq<?' + condition + ' ORDER BY seq DESC LIMIT 80',
          )
            .bind(after || Number.MAX_SAFE_INTEGER)
            .all<Row>()
        ).results.map(decode);
      } else
        // Newest first; the cursor walks backwards through older records.
        records = (
          await env.DB.prepare('SELECT * FROM records WHERE kind=? AND seq<? ORDER BY seq DESC LIMIT 80')
            .bind(kind, after || Number.MAX_SAFE_INTEGER)
            .all<Row>()
        ).results.map(decode);
      // Projects show their concrete result (04/12): works linked to them by projectId.
      if (kind === 'projeto' && records.length) {
        const works = (await env.DB.prepare("SELECT entity_id AS id, content AS title, json_extract(data,'$.artifact.format') AS format, MAX(CAST(json_extract(data,'$.version') AS INTEGER)) AS version, json_extract(data,'$.projectId') AS project FROM records WHERE kind='artefato' AND json_extract(data,'$.projectId') IS NOT NULL GROUP BY entity_id").all<{ id: string; title: string; format: string; version: number; project: string }>()).results;
        for (const r of records) r.data.produced = works.filter((w) => w.project === r.entityId).map(({ title, format, version }) => ({ title, format, version }));
      }
      return json({
        records,
        next: records.length === 80 ? records[records.length - 1]?.seq : null,
      });
    }
    if (path === '/api/export') {
      if (url.searchParams.has('manifest')) return json(await exportManifest(env));
      if (url.searchParams.has('table'))
        return json(
          await exportPage(
            env,
            url.searchParams.get('table')!,
            Number(url.searchParams.get('after')) || 0,
            Number(url.searchParams.get('upper')) || 0,
            Number(url.searchParams.get('revision')) || 0,
          ),
        );
      return exportBackup(env);
    }
    if (path === '/api/monitor') {
      const [lease, calls, retrievals, counts, storage] = await Promise.all([
        env.DB.prepare('SELECT expires FROM lease WHERE id=1').first(),
        env.DB.prepare(
          'SELECT id,model,at,reserved_tokens,actual_tokens,status FROM calls ORDER BY at DESC LIMIT 50',
        ).all(),
        env.DB.prepare('SELECT * FROM retrievals ORDER BY last_at DESC LIMIT 50').all(),
        kindCounts(env.DB),
        env.DB.prepare('SELECT bytes,records FROM storage_meter WHERE id=1').first(),
      ]);
      return json({
        lease,
        calls: calls.results,
        retrievals: retrievals.results,
        counts: counts.results,
        storage,
        usage: await store.usage(),
        sharedUsage:env.BUDGET_DB?await new Store(env.BUDGET_DB).usage():await store.usage(),
        experiment:await experimentInfo(env),
        heartbeat:await env.DB.prepare('SELECT * FROM heartbeats WHERE id=1').first(),
        metrics:(await env.DB.prepare('SELECT * FROM cycle_metrics ORDER BY started_at DESC LIMIT 50').all()).results,
        limits: {
          lite: Math.min(440, Number(env.LITE_DAILY_LIMIT)),
          flash: Math.min(16, Number(env.FLASH_DAILY_LIMIT)),
          logicalBytesCap:180000000,
          physicalBytesGuard:400000000,
        },
        integration:
          'Cotas efetivas e CPU em produção exigem homologação. Nenhum serviço pago é acionado automaticamente.',
      });
    }
    if (path === '/api/ai') {
      if (!authenticated) return json({ error: 'nao_autorizado' }, 401);
      return json(await aiOverview(env));
    }
    return json({ error: 'rota_inexistente' }, 404);
  }
  if (request.method !== 'POST') return json({ error: 'metodo_nao_permitido' }, 405);
  if (authenticated && !(await rateLimit(env, 'write', 30, 60000)))
    return json({ error: 'limite_de_operacoes' }, 429);
  if (path === '/api/ai/config') {
    // Only the responsible observer; the creature has no tool that reaches this.
    if (!authenticated) return json({ error: 'nao_autorizado' }, 401);
    return json(await saveAiConfig(env, await boundedJson(request as unknown as Response, 20000)));
  }
  if (path === '/api/visit') {
    // Public write: bounded per visitor and globally so a script cannot burn the free quotas.
    if (!(await rateLimit(env, 'visit:' + (await ipHash(request)), 4, 3600000)) || !(await rateLimit(env, 'visit:global', 600, 3600000)))
      return json(await visitorsToday(env));
    return json(await recordVisit(env, request));
  }
  if (path === '/api/logout')
    return new Response('{}', {
      headers: { 'set-cookie': 'observador=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' },
    });
  if (path === '/api/birth') {if(env.ENVIRONMENT_ID)return json({error:'Use a confirmação explícita de nascimento.'},409);const state=await birth(env);forgetInsights(env);return json({ state });}
  if(path==='/api/birth/prepare')return json(await coordinate(env,{kind:'birth-preflight'}));
  if(path==='/api/birth/confirm'){const b=z.object({challenge:z.string().uuid(),confirmation:z.literal('QUERO INICIAR ESTA EXISTENCIA')}).strict().parse(await boundedJson(request as unknown as Response,1000));const born=await coordinate(env,{kind:'birth-confirm',data:b});forgetInsights(env);return json(born);}
  if (path === '/api/tick') return json(await coordinate(env,{kind:'cycle'}));
  if(path==='/api/diagnostics/gemini'){const b=z.object({model:z.enum(['lite','flash'])}).strict().parse(await boundedJson(request as unknown as Response,1000));return json(await coordinate(env,{kind:'diagnostic',data:b}));}
  // Real calls to every external source FROM the Worker (01/12): some sites treat datacenter IPs differently.
  if(path==='/api/diagnostics/knowledge'){if(env.ENVIRONMENT_ID!=='homologation')return json({error:'somente_homologacao'},403);const q:Record<string,string>={wikipedia:'arco-íris',wikipedia_en:'rainbow',wikidata:'Machado de Assis',wikcionario:'saudade',wikisource:'O Alienista',openlibrary:'Dom Casmurro',gutenberg:'Dickens',arxiv:'light dispersion',crossref:'rainbow optics',europepmc:'sleep memory',doaj:'pigment color',arte_aic:'rain',arte_met:'sunflowers',commons:'rainbow',nasa_imagens:'nebula'};const out:Record<string,unknown>={};for(const id of sourceIds){const t0=Date.now();try{const r=await knowledgeSearch(id,q[id],Date.now());out[id]={ok:r.results.length>0,n:r.results.length,failed:r.failed,ms:Date.now()-t0,doc:r.results.find((x)=>x.doc)?.doc};}catch(e){out[id]={ok:false,error:e instanceof Error?e.message:'falha'};}}const docs:Record<string,unknown>={};for(const doc of ['wikipedia:29001','wikisource:O Alienista','arte_aic:27992','europepmc:PMC3257301']){try{const d=await openDocument(doc);docs[doc]={ok:d.sections.length>0,sections:d.sections.length,license:d.meta.license};}catch(e){docs[doc]={ok:false,error:e instanceof Error?e.message:'falha'};}}const fs2:Record<string,unknown>={};for(const id of feedIds){try{const items=await readFeed(id,null);fs2[id]={ok:items.length>0,n:items.length,latest:items[0]?.published};}catch(e){fs2[id]={ok:false,error:e instanceof Error?e.message:'falha'};}}return json({at:new Date().toISOString(),sources:out,documents:docs,feeds:fs2});}
  // The observer approves (or declines) a large structure she planned (01/12, world building).
  if(path==='/api/structures/decide'){const b=z.object({id:z.string().regex(/^[a-z0-9_]{1,40}$/),approve:z.boolean()}).strict().parse(await boundedJson(request as unknown as Response,500));const out=await administer(env,async(s)=>{const st=s.world?.structures?.find((x)=>x.id===b.id&&x.status==='aguardando_aprovacao');if(!st)throw new Error('construcao_nao_pendente');st.status=b.approve?'em_construcao':'abandonada';if(b.approve)st.stage=Math.max(st.stage,1);return [entry(s,'construcao',b.approve?`O observador aprovou ${st.nome}.`:`O observador não aprovou ${st.nome}.`,{...st,decisao:b.approve},{entityId:'construcao:'+st.id,origin:'observador',category:'trabalho'})];});forgetInsights(env);return json({ok:true,state:out});}
  if(path==='/api/diagnostics/tools'){const b=await boundedJson(request as unknown as Response,2000) as Record<string,unknown>;return json(await coordinate(env,{kind:'tools',data:b}));}
  if(path==='/api/experiment'){const b=z.object({action:z.enum(['start','stop','step']),hours:z.number().min(1).max(72).optional(),maxCalls:z.number().int().min(1).max(180).optional(),mode:z.enum(['autonomo','acelerado']).optional(),virtualMinutes:z.number().min(0).max(720).optional(),model:z.enum(['lite','flash']).optional()}).strict().parse(await boundedJson(request as unknown as Response,2000));return json(await coordinate(env,{kind:b.action==='start'?'experiment-start':b.action==='stop'?'experiment-stop':'experiment-step',data:b}));}
  if (path === '/api/restore')
    {if(env.ENVIRONMENT_ID==='production')return json({error:'Use backup assinado de origem production.'},403);const restored=await restoreBackup(env, await boundedJson(request as unknown as Response, 8000000));forgetInsights(env);return json(restored);}
  const body = await boundedJson(request as unknown as Response, 5000);
  if (path === '/api/message') {
    const b = z
      .object({ content: z.string().trim().min(1).max(authenticated ? 2000 : 500), id: z.string().uuid() })
      .strict()
      .parse(body);
    if (!authenticated) {
      const visitor = await ipHash(request);
      if (!(await rateLimit(env, 'visit-message:' + visitor, 3, 3600000)) || !(await rateLimit(env, 'visit-message:global', 30, 3600000)))
        return json({ error: 'Muitas mensagens agora. Tente mais tarde.' }, 429);
    }
    if (!(await store.state())) return json({ error: 'A criatura ainda não nasceu.' }, 409);
    const pending = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM inbox WHERE consumed=0',
    ).first<{ count: number }>();
    if ((pending?.count ?? 0) >= 24)
      return json({ error: 'A caixa de mensagens está cheia; aguarde a criatura.' }, 429);
    await env.DB.prepare('INSERT INTO inbox(id,content,at,author) VALUES(?,?,?,?) ON CONFLICT DO NOTHING')
      .bind(b.id, b.content, Date.now(), authenticated ? 'responsavel' : 'visitante')
      .run();
    return json({ queued: true });
  }
  if (path === '/api/settings') {
    const b = z
      .object({ paused: z.boolean(), multiplier: z.number().int().min(1).max(12) })
      .strict()
      .parse(body);
    return json({
      state: await administer(env, async (s) => {
        s.paused = b.paused;
        s.multiplier = b.multiplier;
        return [
          entry(
            s,
            'administracao',
            b.paused ? 'Pausa administrativa ativada.' : 'Configuração temporal atualizada.',
            b,
          ),
        ];
      }),
    });
  }
  if (path === '/api/resource') {
    const b = z
      .object({ id: z.string().max(200), approve: z.boolean() })
      .strict()
      .parse(body);
    return json({
      state: await administer(env, async (s, repo) => {
        const old = await repo.entity(b.id);
        if (!old || old.kind !== 'recurso' || old.data.status !== 'pendente')
          throw new Error('pedido_invalido');
        if (b.approve) {
          // House v2: a catalogue request becomes that object, placed in a room where it fits;
          // anything else becomes a generic decoration. The creature decides later where it goes.
          const { catalogueEntry, findPlacement, kinds } = await import('../shared/house');
          const item = typeof old.data.catalogId === 'string' ? catalogueEntry(old.data.catalogId) : null;
          const kind = item?.kind ?? 'decoracao';
          const object = { id: old.entityId, label: old.content.slice(0, 80), kind, x: 0, y: 0, color: item ? '#b88b68' : '#b8a2d0' };
          const place = findPlacement(s.objects, s.position, object, item?.rooms ?? (kinds[kind].outdoor ? ['jardim'] : ['sala', 'estudio', 'quarto', 'cozinha']));
          if (!place) throw new Error('sem_espaco');
          s.objects.push({ ...object, ...place });
        }
        return [
          entry(
            s,
            'recurso',
            old.content,
            { ...old.data, status: b.approve ? 'aprovado' : 'rejeitado', approvedAt: Date.now() },
            { entityId: old.entityId, origin: 'observador' },
          ),
        ];
      }),
    });
  }
  return json({ error: 'rota_inexistente' }, 404);
}
// Counting every record by kind reads the whole index: computed at most every 10 minutes per
// isolate (04/12), so visitors never multiply D1 reads (the 01/12 outage came from a daily read limit).
const countsMemo = new WeakMap<object, { expires: number; value: Promise<{ results: unknown[] }> }>();
function kindCounts(db: D1Database) {
  const hit = countsMemo.get(db);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = db.prepare('SELECT kind,COUNT(*) AS count FROM records GROUP BY kind').all();
  countsMemo.set(db, { expires: Date.now() + 600000, value });
  value.catch(() => countsMemo.delete(db));
  return value;
}
export const publicGet = new Set(['/api/state', '/api/records', '/api/monitor', '/api/highlights', '/api/logbook', '/api/trajectory', '/api/world', '/api/atlas', '/api/beyond', '/api/integrity', '/api/personality']);
export function isPublicRoute(env: Env, method: string, path: string) {
  if (env.PUBLIC_OBSERVATION !== 'true') return false;
  return (method === 'GET' && publicGet.has(path)) || (method === 'POST' && (path === '/api/message' || path === '/api/visit'));
}
async function ipHash(request: Request) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(request.headers.get('cf-connecting-ip') ?? 'local'));
  return [...new Uint8Array(bytes)].slice(0, 16).map((n) => n.toString(16).padStart(2, '0')).join('');
}
// Error boundary shared by the gateway Worker and the Durable Object executor.
export async function handleApi(request: Request, env: Env): Promise<Response> {
  try {
    return await api(request, env);
  } catch (e) {
    return json({ error: safeError(e) }, e instanceof z.ZodError ? 400 : 409);
  }
}
