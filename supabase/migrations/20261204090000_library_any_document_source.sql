-- Library: share any document, or upload a new file directly.
--
-- Until now a submission had to come from one of the student's own documents
-- whose text extraction had finished ('ready'). Students can now:
--   * share any document they own, whatever its extraction status
--     (uploaded, processing, ready or failed), and
--   * upload a new PDF or DOCX straight to the library. Such a submission has
--     no source document (source_document_id is null), which
--     20261107034407_library_workflow.sql already allows.
-- Ownership is still required whenever a source document is given.

create or replace function private.check_library_material_source()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Direct uploads, and submissions whose source document was later deleted.
  if new.source_document_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from public.documents document
    where document.id = new.source_document_id
      and document.owner_id = new.submitted_by
  ) then
    raise exception 'A library submission must reference a document owned by its submitter.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke execute on function private.check_library_material_source() from public, anon, authenticated;

-- Same rule for the student-facing insert policy (the web server inserts with
-- the service role after its own checks, but the policy stays consistent).
drop policy library_materials_submitter_insert on public.library_materials;

create policy library_materials_submitter_insert
on public.library_materials
for insert
to authenticated
with check (
  submitted_by = (select auth.uid())
  and status = 'pending_review'
  and visibility_scope = 'authenticated'
  and (
    source_document_id is null
    or exists (
      select 1
      from public.documents document
      where document.id = source_document_id
        and document.owner_id = (select auth.uid())
    )
  )
);
