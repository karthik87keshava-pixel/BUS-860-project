# Converts IBC "How Cars Measure Up" (hcmu_e_2026.xlsm) to a plain CSV. Run: python3 -I ibc_csv.py in.xlsm out.csv
import sys, csv, openpyxl
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
ws = wb.worksheets[1]
with open(sys.argv[2], "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["make", "model", "body", "year", "power", "collision", "comprehensive", "dcpd", "ab", "theft"])
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i < 3 or not r[8] or not r[14]:
            continue
        w.writerow([str(r[8]).strip(), str(r[10]).strip(), r[12], int(r[14]), r[16], r[0], r[2], r[4], r[6], r[18]])
