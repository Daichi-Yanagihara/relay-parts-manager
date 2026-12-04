begin;
insert into public.models(model_code,model_name,purpose,notes) values
 ('M-001','保護リレーA','架空送電線の保護','評価用サンプル'),
 ('M-002','保護リレーB','架空変電所の保護',null),
 ('M-003','保護リレーC','架空配電系統の保護',null),
 ('M-000','監視リレー','状態監視',null),
 ('M-999','制御リレー','制御信号の中継',null)
on conflict (model_code) do nothing;
insert into public.units(unit_code,unit_name,model_number,unit_type,summary,specifications) values
 ('U-001','演算ユニット','RX-CPU1','演算','入力信号を処理','架空評価用ユニット'),
 ('U-002','入出力ユニット','RX-IO2','入出力','外部信号の入出力','評価用8チャネル'),
 ('U-003','通信ユニット','RX-COM3','通信','状態情報の通信','評価用通信ポート2系統'),
 ('U-004','電源ユニット','RX-PS4','電源','内部回路への電力供給','評価用電源'),
 ('U-005','表示ユニット','RX-DP5','表示','状態の表示','評価用パネル')
on conflict (unit_code) do nothing;
insert into public.parts(part_code,part_name,part_number,category,subcategory,manufacturer,unit_price,unit,lead_time_days,specifications,notes) values
 ('P-001','制御基板','A-001','電子部品','基板','架空 青葉デバイス',12800,'枚',14,'評価用制御基板','複数の機種とユニットで共用'),
 ('P-002','電源ユニット','PS-100','電源','電源モジュール','架空 星野パワー',9300,'個',21,'評価用絶縁出力',null),
 ('P-003','通信モジュール','CM-200','通信','モジュール','架空 青葉デバイス',6200,'個',10,'評価用通信モジュール',null),
 ('P-004','表示パネル','DP-300','表示','パネル','架空 光野電子',4100,'枚',7,'評価用LED表示',null),
 ('P-005','冷却ファン','CF-100','機構部品','ファン','架空 光野電子',900,'個',5,'評価用小型ファン','使用先なしのサンプル')
on conflict (part_code) do nothing;
insert into public.model_units(model_id,unit_id,quantity)
select m.id,u.id,s.quantity from (values
 ('M-001','U-001',1),('M-001','U-002',2),('M-001','U-004',1),
 ('M-002','U-001',2),('M-002','U-003',1),('M-003','U-003',1),('M-000','U-005',1)
) s(model_code,unit_code,quantity)
join public.models m using(model_code) join public.units u using(unit_code)
on conflict (model_id,unit_id) do nothing;
insert into public.unit_parts(unit_id,part_id,quantity)
select u.id,p.id,s.quantity from (values
 ('U-001','P-001',2),('U-001','P-002',1),('U-002','P-001',1),('U-003','P-003',2),
 ('U-004','P-002',2),('U-005','P-004',1)
) s(unit_code,part_code,quantity)
join public.units u using(unit_code) join public.parts p using(part_code)
on conflict (unit_id,part_id) do nothing;
commit;
