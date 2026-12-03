#!/usr/bin/env python3
"""Read-only Look UpDrone system probe. Reports contain only sanitized response details."""
from __future__ import annotations
import csv, datetime as dt, json, os, re, statistics, sys, time, urllib.error, urllib.request, zipfile
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get('SYSTEM_TEST_OUTPUT_DIR', ROOT / 'artifacts/system-testing')).resolve()
EVIDENCE = OUT / 'LookUpDrone_Test_Evidence'
BASE = os.environ.get('LOOKUPDRONE_BASE_URL', 'http://127.0.0.1:3000').rstrip('/')
TIMEOUT = float(os.environ.get('SYSTEM_TEST_TIMEOUT_SECONDS', '5'))
STATUSES = ('PASS', 'FAIL', 'NOT TESTED')
MODULE = os.environ.get('SYSTEM_TEST_MODULE', 'all').strip().lower()
MODULES = {'all','image','ml','camera','api','database','gps','dashboard','performance','reliability'}

def selected(name):
    return MODULE == 'all' or MODULE == name

def read_env_file():
    # Read only endpoint settings; never emit any values from dotenv files.
    for name in ('.env.local', '.env'):
        path = ROOT / name
        if not path.exists(): continue
        for line in path.read_text(errors='ignore').splitlines():
            match = re.match(r'^\s*([A-Z_]+)\s*=\s*(.*?)\s*$', line)
            if match and match.group(1) in ('MODEL_SERVER_URL', 'PI_CAMERA_URL') and match.group(1) not in os.environ:
                os.environ[match.group(1)] = match.group(2).strip('"\'')

def record(case_id, module, description, preconditions, test_input, expected, actual, status, started, duration=None, error=None, evidence=None):
    elapsed = duration if duration is not None else time.perf_counter() - started
    return {'testCaseId':case_id,'module':module,'description':description,'preconditions':preconditions,'testInput':test_input,'expectedResult':expected,'actualResult':actual,'status':status,'executedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'durationMs':round(elapsed*1000,2),'errorMessage':error,'evidence':evidence}

def request(path, method='GET', data=None):
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={'Content-Type':'application/json'})
    start=time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as response:
            body=response.read(200_000)
            return response.status, body, time.perf_counter()-start, None
    except urllib.error.HTTPError as e:
        return e.code, e.read(200_000), time.perf_counter()-start, None
    except Exception as e:
        return None, b'', time.perf_counter()-start, f'{type(e).__name__}: {str(e)[:240]}'

def main():
    if MODULE not in MODULES:
        raise ValueError(f'Unknown module. Choose one of: {", ".join(sorted(MODULES))}')
    read_env_file(); OUT.mkdir(parents=True, exist_ok=True)
    records=[]; health=None; performance=[]
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    now=time.perf_counter(); status, body, elapsed, err=request('/api/health')
    try: health=json.loads(body) if body else None
    except Exception: health=None
    ok=status==200 and isinstance(health,dict) and health.get('ok') is True
    actual=f'HTTP {status}; JSON health payload received.' if status else f'No response from {BASE}.'
    if health and isinstance(health.get('components'),dict):
        actual += ' Components: ' + ', '.join(f'{k}={v.get("status") if isinstance(v,dict) else v}' for k,v in health['components'].items()) + '.'
    if selected('api'):
        records.append(record('API-001','Backend and API','Read actual application health endpoint','Application server reachable at configured base URL',f'GET {BASE}/api/health','HTTP 200 with ok=true',actual,'PASS' if ok else 'FAIL',now,elapsed,err,'GET /api/health'))
    def save_evidence(name, endpoint, code, duration_ms, error=None):
        # Keep endpoint observations but never persist response bodies, credentials, or coordinates.
        content={'endpoint':endpoint,'httpStatus':code,'durationMs':round(duration_ms,2),'error':error}
        (EVIDENCE/name).write_text(json.dumps(content,indent=2),encoding='utf-8')
        return f'LookUpDrone_Test_Evidence/{name}'
    if selected('api'):
        records[-1]['evidence']=save_evidence('API-001-health.json','GET /api/health',status,elapsed*1000,err)
    if selected('performance'):
        performance.append({'testName':'Health endpoint request','trials':1,'minimumMs':round(elapsed*1000,2),'averageMs':round(elapsed*1000,2),'maximumMs':round(elapsed*1000,2),'failedRequests':int(status is None)})

    # Only requests with no credentials and no mutating side effects.
    for cid, path, method, payload, desc, target in [
        ('API-002','/api/detect','POST',b'{}','Unauthenticated image detection request','api'),
        ('API-003','/api/captures','POST',b'{}','Unauthenticated capture save request','api'),
        ('API-004','/api/device','POST',b'{}','Device telemetry request without bearer token','api'),
        ('CAM-001','/api/camera','GET',None,'Camera stream route authentication boundary','camera'),
    ]:
        if not selected(target): continue
        started=time.perf_counter(); code, resp, dur, error=request(path,method,payload)
        passed=code==401
        records.append(record(cid,'Backend and API' if cid.startswith('API') else 'Camera',desc,'No user or device credentials supplied',f'{method} {path}'+(' with empty JSON' if payload else ''),'HTTP 401 before protected operation',f'HTTP {code}' if code is not None else 'No HTTP response', 'PASS' if passed else ('NOT TESTED' if code is None else 'FAIL'),started,dur,error,f'{method} {path} (unauthenticated; no data written)'))
        records[-1]['evidence']=save_evidence(f'{cid}-response.json',f'{method} {path}',code,dur*1000,error)

    components=(health or {}).get('components',{}) if isinstance(health,dict) else {}
    dbstate=components.get('database')
    if selected('database'):
        if dbstate is None and isinstance(health,dict) and health.get('ok') is True:
            dbstate='connected (inferred from health ok=true; component detail absent)'
        db_ok=dbstate=='connected' or (isinstance(dbstate,str) and dbstate.startswith('connected ('))
        records.append(record('DB-001','PostgreSQL','Observe database connectivity reported by live application health query','Health endpoint available','GET /api/health; application performs SELECT 1','Database reports connected',f'Health component database={dbstate!r}', 'PASS' if db_ok else ('NOT TESTED' if status is None else 'FAIL'),time.perf_counter(),0,error=None,evidence='GET /api/health'))
    for cid,module,component,desc in [
        ('ML-001','Machine learning','model','Model service configured and reachable (health only)'),
        ('CAM-002','Camera','camera','Camera service configured and reachable (health only)'),
        ('GPS-001','GPS and telemetry','drone','Actual latest drone telemetry available'),
    ]:
        target={'ML-001':'ml','CAM-002':'camera','GPS-001':'gps'}[cid]
        if not selected(target): continue
        state=components.get(component)
        if isinstance(state,dict): state=state.get('status')
        if state=='connected': result='PASS'; actual=f'Application health reports {component} connected; no inference/hardware operation performed.'
        elif state in ('unavailable','stale'): result='FAIL'; actual=f'Application health reports {component}={state}.'
        else: result='NOT TESTED'; actual=f'Application health reports {component}={state!r}; required service/device is not available or not configured.'
        if cid=='ML-001' and state=='connected': result='NOT TESTED'; actual='Model health is connected, but no reference-labeled dataset was supplied; inference and metrics were not run.'
        if cid=='CAM-002' and state=='connected': result='NOT TESTED'; actual='Camera health is reachable; frame reception, capture, and reconnect were not exercised.'
        if cid=='GPS-001' and state=='connected': result='NOT TESTED'; actual='Telemetry exists; no physical GPS serial reading was independently verified.'
        records.append(record(cid,module,desc,'Live health endpoint available',f'GET /api/health component {component}','Evidence appropriate to this test, without assuming model/device functionality',actual,result,time.perf_counter(),0,evidence=f'GET /api/health.components.{component}'))

    # Safe unauthenticated page retrieval tests only; does not imply authenticated UI functionality.
    if selected('dashboard'):
        started=time.perf_counter(); code, resp, dur, error=request('/')
        records.append(record('UI-001','Dashboard','Request dashboard entry page','Application server reachable','GET /','HTTP 200 page response',f'HTTP {code}; page bytes={len(resp)}' if code is not None else 'No HTTP response','PASS' if code==200 else ('NOT TESTED' if code is None else 'FAIL'),started,dur,error,'GET / (unauthenticated page response only)'))

    # Repeated lightweight health requests; bounded at five and strictly read-only.
    if selected('reliability') or selected('performance'):
        trials=[]; failures=0
        for _ in range(4):
            c, _, d, e=request('/api/health'); trials.append(d*1000)
            if c!=200: failures+=1
        if selected('performance'):
            performance.append({'testName':'Repeated health retrieval (4 trials)','trials':4,'minimumMs':round(min(trials),2),'averageMs':round(statistics.mean(trials),2),'maximumMs':round(max(trials),2),'failedRequests':failures})
        if selected('reliability'):
            records.append(record('REL-001','Reliability','Four repeated read-only health requests','Application server reachable','4 × GET /api/health','All four responses HTTP 200',f'{4-failures}/4 HTTP 200 responses','PASS' if failures==0 else ('NOT TESTED' if all(x==0 for x in trials) else 'FAIL'),time.perf_counter(),sum(trials)/1000,evidence='4 read-only GET /api/health requests'))
    if selected('performance'):
        performance.append({'testName':'Image preprocessing, ML inference, DB write, history, dashboard loading','trials':0,'minimumMs':None,'averageMs':None,'maximumMs':None,'failedRequests':0})

    # Explicitly account for functionality requiring unsafe writes or unavailable inputs.
    for cid,module,desc,why in [
        ('IMG-001','Image acquisition','Dataset image upload, decoding and preprocessing','No attributed held-out dataset was supplied; write endpoint is protected and persistence would modify account data.'),
        ('ML-002','Machine learning','Per-crop disease metrics and confusion matrix','No attributed labeled test set was supplied; no predictions or metrics are fabricated.'),
        ('DB-002','PostgreSQL','Insert and verify scan/capture test records','Would require a designated test account and controlled test database; runner does not write to configured database.'),
        ('GPS-002','GPS and telemetry','Read real GPS coordinates and validate timestamps','Physical GPS/device reading cannot be asserted from source or demo telemetry.'),
        ('UI-002','Dashboard','Authenticated navigation, filtering, screenshots and displayed-data comparison','No authenticated browser session was provided; page HTTP check alone does not verify UI behavior.'),
        ('CAM-003','Camera','Frames, dimensions, capture, disconnect/reconnect and recovery','Requires Raspberry Pi camera hardware and a controlled disconnection.'),
    ]:
        target={'IMG-001':'image','ML-002':'ml','DB-002':'database','GPS-002':'gps','UI-002':'dashboard','CAM-003':'camera'}[cid]
        if selected(target):
            records.append(record(cid,module,desc,'Required external inputs/hardware/test account available',why,'Execute safely with genuine inputs','Not executed', 'NOT TESTED',time.perf_counter(),0,evidence=None))

    counts={s:sum(r['status']==s for r in records) for s in STATUSES}
    summary={'project':'Look UpDrone','module':MODULE,'generatedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'baseUrl':BASE,'totalTests':len(records),'passed':counts['PASS'],'failed':counts['FAIL'],'notTested':counts['NOT TESTED'],'passPercentage':round(counts['PASS']*100/len(records),2) if records else 0,'records':records,'performance':performance,'hardware':{'camera':components.get('camera','unknown'),'gps':components.get('drone','unknown'),'telemetry':components.get('drone','unknown'),'raspberryPiCameraService':components.get('camera','unknown')},'limitations':['The runner is read-only. Capture and telemetry writes were not attempted.','Health endpoint component status is an application-reported observation, not a direct hardware test.','No dataset predictions, GPS fixes, or screenshots were generated.','UI verification is limited to an unauthenticated page response.']}
    (OUT/'LookUpDrone_System_Test_Report.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    fields=['testCaseId','module','description','preconditions','testInput','expectedResult','actualResult','status','executedAt','durationMs','errorMessage','evidence']
    with (OUT/'LookUpDrone_System_Test_Report.csv').open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.DictWriter(f,fieldnames=fields); w.writeheader(); w.writerows(records)
    write_xlsx(OUT/'LookUpDrone_System_Test_Report.xlsx',summary)
    write_pdf(OUT/'LookUpDrone_Test_Summary.pdf',summary)
    with (OUT/'history.jsonl').open('a',encoding='utf-8') as history:
        history.write(json.dumps({k:summary[k] for k in ('module','generatedAt','totalTests','passed','failed','notTested','passPercentage')})+'\n')
    print(json.dumps({k:summary[k] for k in ('generatedAt','baseUrl','totalTests','passed','failed','notTested','passPercentage')},indent=2))
    print(f'Reports and evidence directory: {OUT}')
    return 0

def write_xlsx(path, data):
    def cell(v): return '<c t="inlineStr"><is><t>'+escape('' if v is None else str(v))+'</t></is></c>'
    sheets=[('Overall Summary',[['Metric','Value'],['Total tests',data['totalTests']],['Passed',data['passed']],['Failed',data['failed']],['Not tested',data['notTested']],['Pass percentage',f"{data['passPercentage']}%"]]),('Detailed Test Cases',[['Test ID','Module','Procedure','Expected result','Actual result','Status','Remarks']]+[[r['testCaseId'],r['module'],r['description'],r['expectedResult'],r['actualResult'],r['status'],r['errorMessage'] or ''] for r in data['records']]),('ML Evaluation',[['Crop','Reference classification','Predicted classification','Confidence','Correct or incorrect','Processing time'],['No labeled dataset supplied','NOT TESTED','NOT TESTED','','NOT TESTED','']]),('Performance',[['Test name','Number of trials','Minimum time ms','Average time ms','Maximum time ms','Failed requests']]+[[p['testName'],p['trials'],p['minimumMs'],p['averageMs'],p['maximumMs'],p['failedRequests']] for p in data['performance']]),('Hardware',[['Component','Observed status'],['Camera',data['hardware']['camera']],['GPS',data['hardware']['gps']],['Telemetry',data['hardware']['telemetry']],['Raspberry Pi camera service',data['hardware']['raspberryPiCameraService']]])]
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>')
        z.writestr('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        names=''.join(f'<sheet name="{n}" sheetId="{i}" r:id="rId{i}"/>' for i,(n,_) in enumerate(sheets,1))
        z.writestr('xl/workbook.xml',f'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>{names}</sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+''.join(f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>' for i in range(1,len(sheets)+1))+'</Relationships>')
        for i,(_,rows) in enumerate(sheets,1):
            xml='<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+''.join('<row>'+''.join(cell(x) for x in row)+'</row>' for row in rows)+'</sheetData></worksheet>'
            z.writestr(f'xl/worksheets/sheet{i}.xml',xml)

def write_pdf(path,data):
    lines=['Look UpDrone System Test Summary',f"Generated: {data['generatedAt']}",f"Base URL: {data['baseUrl']}",f"Total: {data['totalTests']} | PASS: {data['passed']} | FAIL: {data['failed']} | NOT TESTED: {data['notTested']}",f"Pass percentage: {data['passPercentage']}%",'','This report contains actual bounded read-only endpoint observations.']
    y=760; commands=['BT','/F1 12 Tf']
    for line in lines:
        safe=line.encode('ascii','replace').decode().replace('\\','\\\\').replace('(','\\(').replace(')','\\)')
        commands += [f'1 0 0 1 50 {y} Tm ({safe}) Tj']; y-=24
    commands.append('ET'); stream='\n'.join(commands).encode('ascii')
    objects=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',f'<< /Length {len(stream)} >>\nstream\n'.encode()+stream+b'\nendstream']
    out=bytearray(b'%PDF-1.4\n'); offsets=[0]
    for i,obj in enumerate(objects,1): offsets.append(len(out)); out+=f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n'
    xref=len(out); out+=f'xref\n0 {len(objects)+1}\n0000000000 65535 f \n'.encode()
    for off in offsets[1:]: out+=f'{off:010d} 00000 n \n'.encode()
    out+=f'trailer << /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF'.encode(); path.write_bytes(out)

if __name__=='__main__':
    try: sys.exit(main())
    except Exception as exc:
        print(f'System test utility failed: {type(exc).__name__}: {exc}',file=sys.stderr); sys.exit(2)
