revoke execute on function public.submit_recipient_response(text, jsonb, text) from authenticated;
grant execute on function public.submit_recipient_response(text, jsonb, text) to anon;
revoke execute on function public.update_recipient_final_response(text, uuid, text) from authenticated;
grant execute on function public.update_recipient_final_response(text, uuid, text) to anon;
