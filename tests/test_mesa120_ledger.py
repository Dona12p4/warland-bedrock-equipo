"""Synthetic inputs only. No Minecraft folder or game database is accessed."""
import json
import tempfile
import unittest
from pathlib import Path
from tools.reporting.warland_excel import emit


class ReceiptExport(unittest.TestCase):
    def test_current_and_pre_rate_save(self):
        for rates, expected in [
            (None, {}), ("truncated", {}), ('{"heart":-5,"insurance":"!","halfHeart":true}', {}),
            ('{"insurance":30,"heart":80,"halfHeart":40}', {"insurance":30,"heart":80,"halfHeart":40}),
        ]:
            with self.subTest(rates=rates), tempfile.TemporaryDirectory() as tmp:
                props={"warland:p_1":'{"id":"1","name":"Lab"}',"warland:activated_at":7,
                       "warland3:account_1":'{"id":"1","balance":50}',
                       "warland3:transaction_1_1":'{"id":"1_1","healthPoints":1,"quantity":1,"unitPrice":50}',
                       "warland3:transaction_1_2":'{"id":"1_2","quantity":1,"unitPrice":100}'}
                if rates is not None:
                    props["warland3:shop_prices_v1"]=rates
                emit(Path(tmp),props,1000)
                data=json.loads((Path(tmp)/"economy.json").read_text("utf8"))
                self.assertEqual(data["prices"],expected)
                self.assertEqual(data["transactions"]["1_1"]["healthPoints"],1)
                self.assertNotIn("healthPoints",data["transactions"]["1_2"])
