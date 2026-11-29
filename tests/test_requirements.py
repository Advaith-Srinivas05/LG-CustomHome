import contextlib
import io
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import requirements


class RootSetupTests(unittest.TestCase):
    def test_installs_public_key_without_overwriting_existing_keys(self):
        with tempfile.TemporaryDirectory() as directory:
            key = Path(directory) / 'key with spaces'
            key.touch()
            public = 'ssh-ed25519 AAAAtest'
            with patch('builtins.input', return_value=''), patch.object(
                requirements.subprocess, 'run', side_effect=[
                    subprocess.CompletedProcess([], 0, public + '\n'),
                    subprocess.CompletedProcess([], 0),
                ]
            ) as run, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(requirements.setup_root_key('tv', str(key)), str(key))
            call = run.call_args.args[0]
            self.assertIn('StrictHostKeyChecking=ask', call)
            command = call[-1].replace('/home/root/.ssh', directory + '/remote')
            command = command.replace('test "$(id -u)" = 0', 'true')
            remote = Path(directory) / 'remote'
            remote.mkdir()
            authorized = remote / 'authorized_keys'
            authorized.write_text('existing-key\n')
            for _ in range(2):
                subprocess.run(['sh', '-c', command], check=True)
            self.assertEqual(authorized.read_text(), 'existing-key\n' + public + '\n')

    def test_rejects_invalid_host_before_key_creation(self):
        with patch.object(requirements.subprocess, 'run') as run:
            with self.assertRaises(ValueError):
                requirements.setup_root_key('-bad')
            run.assert_not_called()
