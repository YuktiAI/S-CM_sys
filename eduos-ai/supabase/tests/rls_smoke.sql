\set ON_ERROR_STOP 0
insert into institutions(id,name,institution_type) values ('11111111-1111-1111-1111-111111111111','A','school'),('22222222-2222-2222-2222-222222222222','B','school');
insert into auth.users values ('aaaaaaaa-0000-0000-0000-000000000001','admin@a'),('aaaaaaaa-0000-0000-0000-000000000002','stu@a'),('aaaaaaaa-0000-0000-0000-000000000003','lib@a'),('bbbbbbbb-0000-0000-0000-000000000001','admin@b');
insert into app_users(id,institution_id,role,full_name,email) values
('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','admin','Adm','a'),
('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','student','Stu','s'),
('aaaaaaaa-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','librarian','Lib','l'),
('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','admin','AdmB','b');
insert into campuses(id,institution_id,name,code) values ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Main','M');
insert into classes(id,institution_id,campus_id,name) values ('dddddddd-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','cccccccc-0000-0000-0000-000000000001','C1');
insert into students(id,institution_id,user_id,student_number,first_name) values ('eeeeeeee-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000002','1','S');
insert into students(id,institution_id,student_number,first_name) values ('eeeeeeee-0000-0000-0000-000000000002','22222222-2222-2222-2222-222222222222','1','SB');
insert into invoices(id,institution_id,student_id,invoice_number,total_amount) values ('ffffffff-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','eeeeeeee-0000-0000-0000-000000000001','I1',1000);
grant select,insert,update,delete on all tables in schema public to authenticated;
grant select,insert,update,delete on storage.objects to authenticated;
set role authenticated;
\echo '--- student tries to delete class (expect 0 rows)'
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000002';
delete from classes returning id;
\echo '--- student reads class (expect 1)'
select count(*) from classes;
\echo '--- student sees finance view of other school (expect 0 rows for B)'
select institution_id from finance_dashboard_summary;
\echo '--- student branding rpc (expect error)'
select merge_institution_branding('22222222-2222-2222-2222-222222222222','{"x":1}');
\echo '--- librarian inserts payment (expect RLS error)'
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000003';
insert into payments(institution_id,student_id,invoice_id,amount,payment_method) values ('11111111-1111-1111-1111-111111111111','eeeeeeee-0000-0000-0000-000000000001','ffffffff-0000-0000-0000-000000000001',10,'cash');
\echo '--- admin A invoice for school B student (expect error)'
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
insert into invoices(institution_id,student_id,invoice_number,total_amount) values ('11111111-1111-1111-1111-111111111111','eeeeeeee-0000-0000-0000-000000000002','X',5);
\echo '--- admin payment 600 then 600 (second should fail), invoice status'
insert into payments(institution_id,student_id,invoice_id,amount,payment_method) values ('11111111-1111-1111-1111-111111111111','eeeeeeee-0000-0000-0000-000000000001','ffffffff-0000-0000-0000-000000000001',600,'cash');
insert into payments(institution_id,student_id,invoice_id,amount,payment_method) values ('11111111-1111-1111-1111-111111111111','eeeeeeee-0000-0000-0000-000000000001','ffffffff-0000-0000-0000-000000000001',600,'cash');
select paid_amount,status from invoices;
delete from payments; select paid_amount,status from invoices;
\echo '--- admin escalates self to owner (expect error)'
update app_users set role='institution_owner' where id='aaaaaaaa-0000-0000-0000-000000000001';
\echo '--- doc numbers'
select next_document_number('invoice','INV'), next_document_number('invoice','INV');
\echo '--- chart'
select dashboard_chart_data('11111111-1111-1111-1111-111111111111');
\echo '--- rate limit'
select consume_rate_limit('/x',2,24),consume_rate_limit('/x',2,24),consume_rate_limit('/x',2,24);
\echo '--- deactivated admin sees nothing'
reset role; update app_users set status='inactive' where id='aaaaaaaa-0000-0000-0000-000000000001'; set role authenticated;
select count(*) from students;
