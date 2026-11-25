import json
import unittest
from extract import infobox, count, period, wd_year, extract, ROOT
from build_dataset import primary


class ExtractionTests(unittest.TestCase):
    def test_notes_and_nested_pipes_do_not_remove_statistics(self):
        fields,_=infobox('{{Infobox football biography|full_name=Real Name<ref name="x"/>|clubs1=[[Leeds United F.C.|Leeds United]]|caps1=47<ref>note</ref>|goals1=24|position={{nowrap|Centre forward}}}}')
        self.assertEqual(count(fields['caps1']),47)
        self.assertEqual(count(fields['goals1']),24)
        self.assertEqual(fields['position'],'{{nowrap|Centre forward}}')

    def test_unknown_is_not_zero(self):
        for text in ['', '?', 'c. 47', '47–50', '{{unknown}}']:
            with self.assertRaises(ValueError):count(text)
        self.assertEqual(count('0'),0)

    def test_year_precision_and_ambiguous_ranges(self):
        self.assertEqual(period('1990–1995'),(1990,1995))
        self.assertEqual(period('2024–'),(2024,None))
        for text in ['1990/91','1990–1989','1920, 1924']:
            with self.assertRaises(ValueError):period(text)
        self.assertIsNone(wd_year({'qualifiers':{'P580':[{'datavalue':{'value':{'time':'+1920-01-01T00:00:00Z','precision':8}}}]}},'P580'))

    def test_primary_role_is_explicit_not_inferred(self):
        self.assertEqual(primary('FW')['code'],'FW')
        self.assertEqual(primary('[[Midfielder|MF]]')['label'],'Midfielder')
        with self.assertRaises(ValueError):primary('DF/MF')

    def test_all_frozen_league_fields_and_nationality_sources(self):
        data=json.loads((ROOT/'data/football/real/source-checks.json').read_text())
        from extract import COUNTRIES, clean
        for p in data['players']:
            self.assertEqual(COUNTRIES[p['listNationalityCodes'][0]],p['nationality'])
            self.assertEqual(primary(p['listPosition']),p['primaryPosition'])
            for spell in p['spells']:
                f=spell['sourceFields']
                self.assertEqual(count(next(v for k,v in f.items() if k.startswith('caps'))),spell['appearances'])
                self.assertEqual(count(next(v for k,v in f.items() if k.startswith('goals'))),spell['goals'])
                self.assertEqual(period(next(v for k,v in f.items() if k.startswith('years'))),(spell['startYear'],spell['endYear']))
                self.assertIn('Leeds United',clean(next(v for k,v in f.items() if k.startswith('clubs'))))


if __name__=='__main__':unittest.main()
