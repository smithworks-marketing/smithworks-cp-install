import { pageFormAction } from "@/app/forms/actions";
import { formMessageHtml } from "@/lib/html";
import { PublicFormFields, type PublicFormField } from "@/components/PublicForm";
import { formModuleContent } from "@/lib/form-module";
import { formSurfaces } from "@/lib/form-render";

export function FormView({
  formId,
  success,
  sent,
  error,
  returnTo,
  fields,
  stackMd = true,
}: {
  formId: string;
  success: string;
  sent?: boolean;
  error?: string;
  returnTo: string;
  fields: PublicFormField[];
  stackMd?: boolean;
}) {
  const frame = formSurfaces(formModuleContent({ formId }));
  return (
    <section className={frame.sectionClass} style={frame.sectionStyle}>
      <div className={frame.outerClass} style={frame.outerStyle}>
        <div className={frame.innerClass} style={frame.innerStyle}>
          {sent ? <div className="sw-form-sent" role="status" dangerouslySetInnerHTML={{ __html: formMessageHtml(success) }} /> : (
            <>
              {error ? <p className="sw-form-error">{error}</p> : null}
              <form className={stackMd ? "sw-form is-stack-md" : "sw-form"} action={pageFormAction}>
                <input name="formId" type="hidden" value={formId} />
                <input name="returnTo" type="hidden" value={returnTo} />
                <PublicFormFields fields={fields} />
                <button className="btn btn-primary" type="submit">Send</button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
