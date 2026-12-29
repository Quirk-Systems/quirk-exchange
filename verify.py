"""Optional integration test with Codex, Python mcp 1.29.0 and httpx."""
import asyncio, json, os, secrets, shutil, subprocess, tempfile
from pathlib import Path
import httpx
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.client.streamable_http import streamable_http_client

async def exercise(streams):
    async with ClientSession(*streams[:2]) as client:
        await client.initialize()
        names={t.name for t in (await client.list_tools()).tools}
        assert len(names)>=12 and 'quirk_unify' in names,names
        package=json.loads(Path(__file__).with_name('registry.json').read_text())
        tool=next(t for r in package['releases'] for t in r['manifest']['tools'] if t['name']=='quirk_unify')
        comparison=await client.call_tool('quirk_unify',tool['example'])
        assert not comparison.isError and json.loads(comparison.content[0].text)==tool['expected']
        changed=json.loads(json.dumps(tool['example']))
        changed['trial']['negative']='fail'
        failure=await client.call_tool('quirk_unify',changed)
        assert not failure.isError and json.loads(failure.content[0].text)['status']=='handoff_failed'
        assert (await client.call_tool('quirk_unify',{'approved':True})).isError
        for name, inputs, expected in [
            ('quirk_line_lock',{'locked':['Two','One'],'draft':'One\nTwo'},'false'),
            ('quirk_read_skill',{'name':'code-review'},'Quirk Review'),
            ('quirk_search',{'query':'playtest'},'quirk-playtest')]:
            result=await client.call_tool(name,inputs)
            assert not result.isError and expected in result.content[0].text
        bad=await client.call_tool('quirk_line_lock',{})
        assert bad.isError
        print(len(names),'tools discovered, Unify comparison, failed control, three other operations and invalid-input rejection passed',flush=True)

async def verify():
    with tempfile.TemporaryDirectory() as tmp:
        home=Path(tmp)
        root=home/'exchange'
        shutil.copytree(Path(__file__).resolve().parent,root,ignore=shutil.ignore_patterns('.git','.quirk','node_modules','__pycache__'))
        env=dict(os.environ,QUIRK_HOME=str(home/'pins'),CODEX_HOME=str(home/'codex'),QUIRK_TOKEN=secrets.token_hex(32))
        Path(env['CODEX_HOME']).mkdir()
        def cli(*args):
            return subprocess.check_output(args,cwd=root,env=env,text=True)
        for name in {r['manifest']['name'] for r in json.loads((root/'registry.json').read_text())['releases']}:
            cli('node','quirk.mjs','install',name)
        cli('node','quirk.mjs','plugin',str(home/'market'))
        cli('codex','plugin','marketplace','add',str(home/'market'))
        cli('codex','plugin','add','quirk-exchange@quirk-community')
        t=next(i['transport'] for i in json.loads(cli('codex','mcp','list','--json')) if i['name']=='quirk-exchange')
        directory=Path(t['cwd']).resolve()
        assert directory.is_relative_to(home.resolve())
        assert len(list(directory.glob('skills/*/SKILL.md')))>=11
        assert (directory/'skills/code-review/assets/01-scope-card.md').is_file()
        server=StdioServerParameters(command=t['command'],args=t['args'],cwd=t['cwd'])
        async with stdio_client(server) as streams:
            await exercise(streams)
        cli('codex','plugin','remove','quirk-exchange@quirk-community')
        cli('codex','plugin','marketplace','remove','quirk-community')
        proc=subprocess.Popen(['node','quirk.mjs','api','--ephemeral'],cwd=root,env=env,stdout=subprocess.PIPE,text=True)
        try:
            prefix='Quirk API and MCP on http://127.0.0.1:'
            line=proc.stdout.readline().strip()
            assert line.startswith(prefix),line
            port=int(line[len(prefix):])
            assert 0<port<=65535
            async with httpx.AsyncClient(headers={'Authorization':'Bearer '+env['QUIRK_TOKEN']},trust_env=False) as http:
                async with streamable_http_client(f'http://127.0.0.1:{port}/mcp',http_client=http) as streams:
                    await exercise(streams)
        finally:
            proc.terminate()
            proc.wait()
        print('Installed Codex stdio snapshot, removal and stateless Streamable HTTP passed')
asyncio.run(verify())
