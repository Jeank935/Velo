"""Emit only public, single-line Quality Gate fields for GitHub Actions."""
import http.client
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlencode


def query(endpoint, **params):
    connection = http.client.HTTPSConnection("sonarcloud.io", timeout=10)
    try:
        connection.request("GET", "/api/" + endpoint + "?" + urlencode(params),
                           headers={"Authorization": "Bearer " + os.environ["SONAR_TOKEN"]})
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError("SonarCloud API unavailable")
        return json.load(response)
    finally:
        connection.close()


def current_gate():
    lines = Path(".scannerwork/report-task.txt").read_text().splitlines()
    report = dict(line.split("=", 1) for line in lines if "=" in line)
    task = query("ce/task", id=report["ceTaskId"])["task"]
    if task["status"] != "SUCCESS" or task["componentKey"] != "Velo-LojaGas":
        return {}
    return query("qualitygates/project_status", analysisId=task["analysisId"])["projectStatus"]


def describe(condition):
    metric = condition["metricKey"]
    labels = {
        "new_duplicated_lines_density": "Duplicación de código nuevo",
        "new_coverage": "Cobertura de código nuevo",
        "new_security_hotspots_reviewed": "Puntos sensibles revisados en código nuevo",
    }
    if metric in labels and condition.get("comparator") in ("GT", "LT"):
        limit = "máximo" if condition["comparator"] == "GT" else "mínimo"
        value = float(condition["actualValue"])
        threshold = float(condition["errorThreshold"])
        return f"{labels[metric]}: {value:g} % ({limit} {threshold:g} %)".replace(".", ",")
    return {
        "new_security_rating": "Seguridad del código nuevo",
        "new_maintainability_rating": "Mantenibilidad del código nuevo",
        "new_reliability_rating": "Fiabilidad del código nuevo",
    }.get(metric, "Otro criterio de calidad")


def summary(gate):
    conditions = gate.get("conditions", [])
    failed = [describe(c) for c in conditions if c["status"] == "ERROR"]
    passed = sum(c["status"] == "OK" for c in conditions)
    if not conditions:
        return ""
    detail = f"{passed} de {len(conditions)} criterios aprobados"
    if failed:
        detail += " · " + " · ".join(failed[:3])
    return detail


if __name__ == "__main__":
    try:
        gate = current_gate()
        if gate.get("status") in ("OK", "ERROR"):
            print("status=" + gate["status"])
            print("detail=" + summary(gate))
    except (OSError, http.client.HTTPException, ValueError, KeyError, TypeError):
        print("::notice::No se pudo consultar el detalle de SonarQube.", file=sys.stderr)
