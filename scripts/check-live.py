#!/usr/bin/env python3
"""Read-only HTTP smoke checks. Defaults to localhost; --production explicitly checks the live origin.
Checks served resources, not indexing, crawler IP access, native iOS association or ranking.
"""
from __future__ import annotations
import argparse,difflib,hashlib,json,re,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError,URLError
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]

def fetch(base: str,path: str,cache_bust: str | None = None):
    suffix=('?readykin_check='+cache_bust) if cache_bust else ''
    req=Request(base+path+suffix,headers={'User-Agent':'ReadyKin-DeploymentCheck/1.0','Accept-Encoding':'identity','Cache-Control':'no-cache'})
    try:
        with urlopen(req,timeout=15) as r:
            return r.status,{k.lower():v for k,v in r.headers.items()},r.read(8*1024*1024),r.geturl()
    except HTTPError as e:
        return e.code,{k.lower():v for k,v in e.headers.items()},e.read(8*1024*1024),e.geturl()

# Cloudflare Web Analytics adds its beacon script to some responses (it did for GitHub's
# runners but not for every visitor). It isn't part of the build, so drop only that tag.
CLOUDFLARE_BEACON=re.compile(rb'<script\b[^>]*\bsrc="https://static\.cloudflareinsights\.com/beacon\.min\.js[^"]*"[^>]*>\s*</script>\n?')

def without_cloudflare_beacon(body: bytes) -> bytes:
    return CLOUDFLARE_BEACON.sub(b'',body)

def built_file(path: str) -> Path:
    rel=path.lstrip('/')
    return ROOT/(rel+'index.html' if rel=='' or rel.endswith('/') else rel)

def print_first_difference(path: str, served: bytes, limit: int = 40) -> None:
    """Show how the served page differs from the built one, so a hash mismatch can be diagnosed."""
    try:expected=built_file(path).read_text(encoding='utf-8').splitlines()
    except OSError as e:
        print(f'Cannot read the built copy of {path}: {e}',file=sys.stderr);return
    actual=served.decode('utf-8','replace').splitlines()
    diff=list(difflib.unified_diff(expected,actual,'built'+path,'served'+path,n=1,lineterm=''))
    print(f'First mismatched page {path}: {len(diff)} diff lines, showing up to {limit}.',file=sys.stderr)
    for line in diff[:limit]:print(line[:240]+(' …' if len(line)>240 else ''),file=sys.stderr)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--production',action='store_true')
    ap.add_argument('--cache-bust',help='Production-only deployment identifier used to bypass stale CDN objects.')
    ap.add_argument('--base-url',default='http://127.0.0.1:8765',help='Local preview origin; use --production for live checks.')
    args=ap.parse_args()
    manifest=json.loads((ROOT/'site-src/data/build-manifest.json').read_text())
    base=(manifest['site_url'] if args.production else args.base_url).rstrip('/')
    u=urlsplit(base)
    if u.username or u.password or u.query or u.fragment or u.path or (not args.production and u.hostname not in ['127.0.0.1','localhost']):
        raise SystemExit('Use a local HTTP origin, or --production for the configured HTTPS production origin.')
    if args.production and u.scheme!='https':raise SystemExit('Production checks require HTTPS.')
    if args.cache_bust and (not args.production or not re.fullmatch(r'[A-Za-z0-9._-]{1,80}',args.cache_bust)):
        raise SystemExit('--cache-bust requires --production and a short deployment identifier.')
    checks=[]
    shown_difference=False
    def record(name,passed,detail=''):
        checks.append({'check':name,'passed':bool(passed),'detail':detail})
    try:
        for path,p in manifest['pages'].items():
            status,headers,body,final=fetch(base,path,args.cache_bust);text=body.decode('utf-8')
            record(path+' status',status==200,f'HTTP {status}')
            record(path+' html','text/html' in headers.get('content-type',''))
            if p['indexable']:
                record(path+' canonical',f'href="{manifest["site_url"]+path}"' in text)
                page=without_cloudflare_beacon(body)
                actual = hashlib.sha256(page).hexdigest()
                detail = (f'expected={p["sha256"]}; actual={actual}; '
                          + '; '.join(f'{key}={headers.get(key,"(absent)")}' for key in
                                      ('cf-cache-status','age','etag','cache-control','content-encoding')))
                record(path+' current generated HTML',actual==p['sha256'],detail)
                if actual!=p['sha256'] and not shown_difference:
                    print_first_difference(path,page);shown_difference=True
            else:record(path+' noindex','name="robots" content="noindex' in text)
        for source, filename in manifest.get('asset_versions', {}).items():
            status,headers,body,final=fetch(base,'/'+filename,args.cache_bust)
            expected=hashlib.sha256((ROOT/source).read_bytes()).hexdigest()
            actual=hashlib.sha256(body).hexdigest()
            record(filename+' current asset',status==200 and actual==expected,
                   f'HTTP {status}; expected={expected}; actual={actual}; cache={headers.get("cf-cache-status","(absent)")}')
        for path in ['/robots.txt','/sitemap.xml','/'+manifest['indexnow_key_file'],'/images/social/readykin-social.jpg']:
            status,headers,body,final=fetch(base,path,args.cache_bust)
            record(path+' status',status==200,f'HTTP {status}')
            record(path+' content',body==(ROOT/path.lstrip('/')).read_bytes())
        for filename,expected in json.loads((ROOT/'tests/protected-files.json').read_text()).items():
            status,headers,body,final=fetch(base,'/'+filename,args.cache_bust)
            record(filename+' preserved',status==200 and hashlib.sha256(body).hexdigest()==expected)
            if filename.endswith('apple-app-site-association'):
                record('Apple association content type','application/json' in headers.get('content-type','') or 'application/pkcs7-mime' in headers.get('content-type',''),headers.get('content-type',''))
                clean_final=urlsplit(final)._replace(query='',fragment='').geturl()
                record('Apple association no redirect',clean_final==base+'/'+filename)
            if filename.endswith('assetlinks.json'):
                record('Android association content type','application/json' in headers.get('content-type',''),headers.get('content-type',''))
                clean_final=urlsplit(final)._replace(query='',fragment='').geturl()
                record('Android association no redirect',clean_final==base+'/'+filename)
        if manifest.get('verification_file'):
            path='/'+manifest['verification_file'];status,headers,body,final=fetch(base,path,args.cache_bust)
            record('Verification file exact content',status==200 and body==(ROOT/path.lstrip('/')).read_bytes(),'Does not confirm account verification.')
        status,headers,body,final=fetch(base,'/readykin-this-path-must-not-exist',args.cache_bust)
        record('Unknown URL is genuine HTTP 404',status==404,f'HTTP {status}')
        record('Custom 404 is noindex','noindex' in body.decode('utf-8','replace'))
        for path in ['/site-src/data/site.json','/scripts/build-site.py','/tests/protected-files.json','/docs/CONTENT_REVIEW.md']:
            status,headers,body,final=fetch(base,path,args.cache_bust)
            record('Source not published: '+path,status==404,f'HTTP {status}')
    except (URLError,TimeoutError,UnicodeError,OSError) as e:
        record('HTTP check completed',False,str(e))
    report={'checked_at':datetime.now(timezone.utc).isoformat(),'base_url':base,'mode':'production' if args.production else 'local','status':'passed' if all(x['passed'] for x in checks) else 'failed','checks':len(checks),'failures':[x for x in checks if not x['passed']],'results':checks,'scope':'Read-only HTTP checks. Not a crawl/indexing, security, privacy, performance or native-device certification.'}
    out=ROOT/'reports'/('production-http-validation.json' if args.production else 'http-validation.json');out.parent.mkdir(exist_ok=True);out.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k!='results'},indent=2))
    return 0 if report['status']=='passed' else 1
if __name__=='__main__':sys.exit(main())
