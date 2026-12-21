#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

"""Runs the manifest checks addons.thunderbird.net makes besides the linter, with ATN's own code.

On upload, devhub/views.py json_upload_detail() calls files/utils.py parse_addon(): ManifestJSONExtractor (GUID,
strict_max_version for Experiments, strict_min_version for MV3, ...) and check_xpi_info() (version string, ...). Each
ValidationError it raises is shown as a validation error. This downloads those files from ATN's master branch and runs
them, standing in for Django and the database: the add-on is new (no GUID clash), the user may submit it, and every
application version exists. Prints one line per error; exits 1 on an error. Usage: atn_checks.py <xpi>
"""

import ast
import importlib
import importlib.abc
import importlib.util
import io
import sys
import types
import urllib.request

ATN = "https://raw.githubusercontent.com/thunderbird/addons-server/master/src/olympia/"
# ATN runs Django 1.11; django.utils.jslex (strips comments from manifest.json) is plain Python.
JSLEX = "https://raw.githubusercontent.com/django/django/stable/1.11.x/django/utils/jslex.py"
# Modules run from their real source. Everything else under STUBBED is a stand-in.
REAL = {
    "olympia.files.utils": ATN + "files/utils.py",
    "olympia.constants.base": ATN + "constants/base.py",
    "olympia.constants.applications": ATN + "constants/applications.py",
    "olympia.versions.compare": ATN + "versions/compare.py",
    "olympia.lib.unicodehelper": ATN + "lib/unicodehelper.py",
    "django.utils.jslex": JSLEX,
}
STUBBED = ("django", "six", "flufl", "rdflib", "defusedxml", "olympia", "product_details")


def fetch(url):
    with urllib.request.urlopen(url, timeout=60) as res:
        return res.read().decode("utf-8")


class AnyAttribute(type):
    def __getattr__(cls, name):
        return cls()


class Anything(metaclass=AnyAttribute):
    """Stands in for whatever a stubbed module offers: a class, callable, any attribute, falsy."""

    def __init__(self, *args, **kwargs):
        pass

    def __call__(self, *args, **kwargs):
        return Anything()

    def __getattr__(self, name):
        return Anything()

    def __bool__(self):
        return False

    def __iter__(self):
        return iter(())


class StubModule(types.ModuleType):
    __path__ = []  # A package, so that submodules import.

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        if f"{self.__name__}.{name}" in REAL:
            return importlib.import_module(f"{self.__name__}.{name}")
        return Anything


class Finder(importlib.abc.MetaPathFinder, importlib.abc.Loader):
    def find_spec(self, name, path=None, target=None):
        if name in REAL or name.split(".")[0] in STUBBED:
            return importlib.util.spec_from_loader(name, self, is_package=name not in REAL)
        return None

    def create_module(self, spec):
        return None if spec.name in REAL else StubModule(spec.name)

    def exec_module(self, module):
        if module.__name__ in REAL:
            exec(compile(SOURCES[module.__name__], REAL[module.__name__], "exec"), module.__dict__)


class ValidationError(Exception):
    def __init__(self, message, *args, **kwargs):
        super().__init__(message)
        self.messages = [str(message)]


def settings_from(source):
    """ATN's settings_base.py values that are plain expressions (sizes, paths are not needed)."""
    values = {}
    for node in ast.parse(source).body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
            try:
                values[node.targets[0].id] = eval(compile(ast.Expression(node.value), "settings", "eval"), {}, {})
            except Exception:
                pass
    return types.SimpleNamespace(**values)


def install_stubs(settings):
    def module(name, **attrs):
        m = StubModule(name)
        m.__dict__.update(attrs)
        sys.modules[name] = m
        parent, _, child = name.rpartition(".")
        if parent:
            setattr(importlib.import_module(parent), child, m)
        return m

    identity = lambda s, *a, **k: s  # noqa: E731
    module("django.conf", settings=settings)
    module("django.forms", ValidationError=ValidationError)
    module("django.utils.translation", gettext=identity, gettext_lazy=identity, ugettext=identity,
           ugettext_lazy=identity)
    module("django.utils.encoding", force_text=lambda s, *a, **k: s.decode() if isinstance(s, bytes) else str(s))
    module("six", text_type=str, string_types=(str,), binary_type=bytes, BytesIO=io.BytesIO, PY3=True,
           iteritems=lambda d: iter(d.items()))
    module("olympia.core", get_user=lambda: None, logger=module("olympia.core.logger", getLogger=Anything))
    module("olympia.access", acl=types.SimpleNamespace(submission_allowed=lambda user, data: True))
    module("olympia.addons.utils", verify_mozilla_trademark=lambda name, user: None)
    module("olympia.users.utils", system_addon_submission_allowed=lambda user, data: True,
           mozilla_signed_extension_submission_allowed=lambda user, data: True)

    class NoAddons:
        objects = unfiltered = Anything()  # filter(...).exists() is falsy: no add-on has the GUID yet.

        @staticmethod
        def resolve_webext_translations(data, xpi):
            return data

    module("olympia.addons.models", Addon=NoAddons, DeniedGuid=NoAddons)

    amo = module("olympia.amo")
    for name in ("olympia.constants.base", "olympia.constants.applications"):
        amo.__dict__.update({k: v for k, v in vars(__import__(name, fromlist=["*"])).items() if not k.startswith("_")})


def main(xpi):
    global SOURCES
    SOURCES = {name: fetch(url) for name, url in REAL.items()}
    sys.meta_path.insert(0, Finder())
    install_stubs(settings_from(fetch(ATN + "lib/settings_base.py")))

    utils = importlib.import_module("olympia.files.utils")

    # The database: ATN only accepts versions listed in its AppVersion table; here every version exists.
    utils.get_appversions = lambda app, min_version, max_version: (min_version, max_version)
    try:
        with open(xpi, "rb") as f:
            utils.parse_xpi(f, addon=None, minimal=False, user=None)
    except ValidationError as e:
        for message in e.messages:
            print(f"error: {message}")
        return 1
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
