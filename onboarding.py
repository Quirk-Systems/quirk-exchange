"""Verify the npm archive in disposable offline user profiles (POSIX)."""
import json
from pathlib import Path
import os
import subprocess
import tempfile


def run(*command, expected_error=None, cwd, env):
    proc = subprocess.run(command, cwd=cwd, env=env, text=True, capture_output=True, check=False)
    if expected_error == 'review':
        if proc.returncode != 1 or not json.loads(proc.stdout)['results'][0]['needsReview']:
            raise RuntimeError('Expected a review flag')
    elif expected_error is not None:
        # Runtime warnings can precede the actual CLI diagnostic on stderr.
        messages = [line for line in proc.stderr.splitlines() if line.startswith('Quirk:')]
        if proc.returncode != 1 or messages != [f"Quirk: {expected_error}"]:
            raise RuntimeError(f"Expected {expected_error}, got {proc.returncode}: {proc.stderr}")
    elif proc.returncode != 0:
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
    declared = json.loads((source / 'package.json').read_text())['files']
    assert {f['path'] for f in build['files']} == {*declared, 'package.json'}
    for item in build['files']:
        path = Path(item['path'])
        assert '.quirk' not in path.parts and path.name != 'private.html' and not (
            path.name.endswith(('.quirk.json', '.tgz'))), f'Private artifact in npm package: {path}'
    people = [base / 'maker', base / 'recipient']
    for person in people:
        person.mkdir()
        npm('install', '--global', '--prefix', str(person), str(archive))

    def cli(i, *args, expected_error=None):
        home = people[i]
        return run(home / 'bin' / 'quirk', *args, expected_error=expected_error, cwd=home,
                   env=dict(env, HOME=str(home)))

    assert '  quirk search [words]' in cli(0, 'help').splitlines()
    cli(0, 'unknown-command', expected_error='Unknown command. Run quirk help')
    assert 'quirk-line-lock' in cli(0, 'search', 'writing')
    cli(0, 'unify', '--example', expected_error='Install quirk-unify first')
    cli(0, 'install', 'quirk-unify@0.2.0')
    result = json.loads(cli(0, 'unify', '--example'))
    assert result == json.loads(cli(0, 'run', 'quirk_unify', '--example'))
    assert result['status'] == 'consistent' and result['authority'] == 'none'
    assert json.loads(cli(1, 'list')) == {}
    cli(0, 'remove', 'quirk-unify')
    assert json.loads(cli(0, 'list')) == {}
    print("Unify pin, example, isolation and removal passed")
    demo = source / 'examples' / 'possibilities.json'
    cli(0, 'possibilities', 'bind', str(demo), 'fictional-owner', 'fictional-project')
    cli(0, 'install', 'quirk-line-lock@0.1.0')
    assert json.loads(cli(0, 'run', 'quirk_line_lock', '--example'))['positions'] == [2, 3]
    assert json.loads(cli(1, 'impact', '--demo'))['results'][1]['missingAfter'] == ['quirk_revision_card']
    before = cli(0, 'history')
    impact = json.loads(cli(0, 'impact', 'quirk-line-lock@0.2.0', 'quirk_revision_card', expected_error='review'))['results'][0]
    assert impact['missingNow'] == ['quirk_revision_card'] and impact['missingAfter'] == []
    assert impact['needsReview'] and impact['skills']['changed'] == ['quirk-line-lock']
    assert cli(0, 'history') == before
    cli(0, 'update', 'quirk-line-lock')
    cli(0, 'run', 'quirk_revision_card', '--example')
    assert impact['hypotheticalRediscovery']['wouldOpen'] == ['EXAMPLE-01']
    pending = json.loads(cli(0, 'possibilities', 'list'))['pending']
    assert len(pending)==1 and pending[0]['authority']=='none'
    assert not json.loads(cli(1, 'possibilities', 'list'))['bound']
    cli(0, 'possibilities','review','EXAMPLE-01','review.json')
    assert json.loads((people[0] / 'review.json').read_text())['revision'] == pending[0]['reviewId']
    cli(0, 'rollback', 'quirk-line-lock')
    assert not json.loads(cli(0, 'possibilities', 'list'))['pending']
    print("Private registry preview, review, export, profile separation and withdrawal passed")
    assert json.loads(cli(0, 'list'))['quirk-line-lock']['version'] == '0.1.0'
    cli(0, 'run', 'quirk_revision_card', '--example',
        expected_error='Install package first or supply JSON for discovery')
    assert json.loads(cli(1, 'list')) == {}
    print("Two isolated offline npm installs, search, run, update and rollback passed")

    created = cli(0, 'create', 'fresh-start')
    assert created.strip().endswith('then run quirk pack fresh-start')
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
        cli(1, 'import', package, '0' * 64, expected_error='Expected digest differs')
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
    public = (people[1] / 'public.html').read_bytes()
    assert public == (source / 'Exchange.html').read_bytes() and b'fresh-start' not in public
    cli(1, 'exchange', 'private.html', '--include-local')
    private = (people[1] / 'private.html').read_bytes()
    assert private != public and b'fresh-start' in private
    pins = cli(1, 'list')
    npm('uninstall', '--global', '--prefix', str(people[1]), 'quirk-exchange')
    assert not (people[1] / 'bin' / 'quirk').exists()
    npm('install', '--global', '--prefix', str(people[1]), str(archive))
    assert cli(1, 'list') == pins
    cli(1, 'rollback', 'fresh-start')
    assert json.loads(cli(1, 'list'))['fresh-start']['version'] == '0.1.0'
    print("Bundled-only export, reinstall with retained state and creator package rollback passed")
