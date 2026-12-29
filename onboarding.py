"""Verify the npm archive in disposable offline user profiles (POSIX)."""
import json
from pathlib import Path
import os
import subprocess
import tempfile


def run(*command, check=True, cwd, env):
    proc = subprocess.run(command, cwd=cwd, env=env, text=True, capture_output=True)
    if (proc.returncode == 0) != check:
        raise RuntimeError(f"Unexpected result for {command[0]}: {proc.stderr}")
    return proc.stdout


source = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    base = Path(tmp)
    env = dict(os.environ, HOME=tmp, npm_config_cache=str(base / 'cache'))
    env.pop('QUIRK_HOME', None)

    def npm(*args):
        return run('npm', *args, '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
                   cwd=source, env=env)

    build = json.loads(npm('pack', '--json', '--pack-destination', tmp))[0]
    archive = base / build['filename']
    assert all('.quirk/' not in f['path'] and not f['path'].endswith('.quirk.json')
               for f in build['files'])
    people = [base / 'maker', base / 'recipient']
    for person in people:
        person.mkdir()
        npm('install', '--global', '--prefix', str(person), str(archive))

    def cli(i, *args, success=True):
        home = people[i]
        return run(home / 'bin' / 'quirk', *args, check=success, cwd=home,
                   env=dict(env, HOME=str(home)))

    assert 'quirk-line-lock' in cli(0, 'search', 'writing')
    cli(0, 'install', 'quirk-line-lock@0.1.0')
    assert json.loads(cli(0, 'run', 'quirk_line_lock', '--example'))['positions'] == [2, 3]
    cli(0, 'update', 'quirk-line-lock')
    cli(0, 'run', 'quirk_revision_card', '--example')
    cli(0, 'rollback', 'quirk-line-lock')
    cli(0, 'run', 'quirk_revision_card', '--example', success=False)
    assert json.loads(cli(1, 'list')) == {}
    print("Two isolated offline npm installs, search, run, update and rollback passed")

    cli(0, 'create', 'fresh-start')
    package = people[0] / 'fresh-start.quirk.json'
    for version in ('0.1.0', '0.2.0'):
        editable = people[0] / 'fresh-start' / 'quirk.json'
        data = json.loads(editable.read_text())
        data['version'] = version
        data['description'] = f'Synthetic classroom test {version}'
        editable.write_text(json.dumps(data))
        digest = json.loads(cli(0, 'validate', 'fresh-start'))['sha256']
        if package.exists():
            package.unlink()
        cli(0, 'pack', 'fresh-start')
        assert json.loads(cli(1, 'inspect', package))['sha256'] == digest
        cli(1, 'import', package, '0' * 64, success=False)
        cli(1, 'import', package, digest)
        if version == '0.1.0':
            assert json.loads(cli(1, 'list')) == {}
            cli(1, 'install', 'fresh-start')
        else:
            cli(1, 'update', 'fresh-start')
        assert json.loads(cli(1, 'list'))['fresh-start']['version'] == version
        result = json.loads(cli(1, 'run', 'fresh_start_note', '--example'))
        assert result == data['tools'][0]['expected']
    print("Creator to recipient transfer of two versions, wrong digest refusal and activation passed")
    cli(1, 'exchange', 'public.html')
    assert (people[1] / 'public.html').read_bytes() == (source / 'Exchange.html').read_bytes()
    pins = cli(1, 'list')
    npm('uninstall', '--global', '--prefix', str(people[1]), 'quirk-exchange')
    assert not (people[1] / 'bin' / 'quirk').exists()
    npm('install', '--global', '--prefix', str(people[1]), str(archive))
    assert cli(1, 'list') == pins
    cli(1, 'rollback', 'fresh-start')
    assert json.loads(cli(1, 'list'))['fresh-start']['version'] == '0.1.0'
    print("Bundled-only export, reinstall with retained state and creator package rollback passed")
