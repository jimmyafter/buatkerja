-- An outsourcing partner can be added without an SSM number (several partners may have none; a number given must still be unique).
alter table public.outsource_partners alter column ssm_registration_no drop not null;
