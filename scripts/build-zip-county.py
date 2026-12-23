#!/usr/bin/env python3
"""Build public-data/zip-county.json from the U.S. Census Bureau 2020 ZCTA-to-County Relationship File.
Source page: https://www.census.gov/geographies/reference-files/time-series/geo/relationship-files.2020.html
File: tab20_zcta520_county20_natl.txt (pipe-delimited). For each ZCTA we keep the county with the largest land area
inside it (AREALAND_PART). A ZCTA is a Census approximation of a ZIP code, not the same thing (see /method).
Usage: python3 -I scripts/build-zip-county.py <path to tab20_zcta520_county20_natl.txt>"""
import csv, json, sys
STATE_BY_FIPS = {"01":"AL","02":"AK","04":"AZ","05":"AR","06":"CA","08":"CO","09":"CT","10":"DE","11":"DC","12":"FL","13":"GA","15":"HI","16":"ID","17":"IL","18":"IN","19":"IA","20":"KS","21":"KY","22":"LA","23":"ME","24":"MD","25":"MA","26":"MI","27":"MN","28":"MS","29":"MO","30":"MT","31":"NE","32":"NV","33":"NH","34":"NJ","35":"NM","36":"NY","37":"NC","38":"ND","39":"OH","40":"OK","41":"OR","42":"PA","44":"RI","45":"SC","46":"SD","47":"TN","48":"TX","49":"UT","50":"VT","51":"VA","53":"WA","54":"WV","55":"WI","56":"WY","60":"AS","66":"GU","69":"MP","72":"PR","78":"VI"}
best = {}; counties = {}
with open(sys.argv[1], encoding="utf-8-sig", newline="") as f:
    for row in csv.DictReader(f, delimiter="|"):
        z, c = row["GEOID_ZCTA5_20"], row["GEOID_COUNTY_20"]
        if not z or not c: continue
        area = int(row["AREALAND_PART"] or 0)
        if z not in best or area > best[z][1]: best[z] = (c, area)
        counties[c] = [row["NAMELSAD_COUNTY_20"], STATE_BY_FIPS.get(c[:2], "")]
out = {"source": "U.S. Census Bureau, 2020 ZCTA-to-County Relationship File (tab20_zcta520_county20_natl.txt)",
       "rule": "county with the largest land area inside the ZCTA",
       "zips": {z: v[0] for z, v in sorted(best.items())}, "counties": dict(sorted(counties.items()))}
json.dump(out, open("public-data/zip-county.json", "w"), separators=(",", ":"))
print(len(best), "ZCTAs,", len(counties), "counties")
