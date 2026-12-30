import { FileWorkflow } from './ToolLayout';
import React, { ReactNode, useContext, useEffect } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { Formik, FormikValues, useFormikContext } from 'formik';
import ToolOptions, { GetGroupsType } from '@components/options/ToolOptions';
import ToolInputAndResult from '@components/ToolInputAndResult';
import ToolInfo from '@components/ToolInfo';
import Separator from '@components/Separator';
import ToolExamples, {
  CardExampleType
} from '@components/examples/ToolExamples';
import { ToolComponentProps } from '@tools/defineTool';
import { CustomSnackBarContext } from '../contexts/CustomSnackBarContext';

const FormikListenerComponent = <T,>({
  input,
  compute,
  onValuesChange
}: {
  input: any;
  compute: (optionsValues: T, input: any) => void;
  onValuesChange?: (values: T) => void;
}) => {
  const { values } = useFormikContext<T>();
  const { showSnackBar } = useContext(CustomSnackBarContext);

  React.useEffect(() => {
    try {
      compute(values, input);
    } catch (exception: unknown) {
      if (exception instanceof Error) showSnackBar(exception.message, 'error');
      else console.error(exception);
    }
  }, [values, input, showSnackBar]);

  useEffect(() => {
    onValuesChange?.(values);
  }, [onValuesChange, values]);
  return null; // This component doesn't render anything
};

interface ToolContentProps<Options, Input> extends ToolComponentProps {
  inputComponent?: ReactNode;
  resultComponent?: ReactNode;
  renderCustomInput?: (
    values: Options,
    setFieldValue: (fieldName: string, value: any) => void
  ) => ReactNode;
  initialValues: Options;
  /**
   * should return non-empty array or null
   */
  getGroups: GetGroupsType<Options> | null;
  compute: (optionsValues: Options, input: Input) => void;
  toolInfo?: {
    title: string;
    description?: string;
  };
  input?: Input;
  exampleCards?: CardExampleType<Options>[];
  setInput?: React.Dispatch<React.SetStateAction<Input>>;
  validationSchema?: any;
  onValuesChange?: (values: Options) => void;
  verticalGroups?: boolean;
  review?: {
    label: string;
    busy: boolean;
    ready: boolean;
    summary: string;
    clear: () => void;
  };
}

export default function ToolContent<T extends FormikValues, I>({
  title,
  inputComponent,
  resultComponent,
  initialValues,
  getGroups,
  compute,
  toolInfo,
  exampleCards,
  input,
  setInput,
  validationSchema,
  renderCustomInput,
  onValuesChange,
  review,
  verticalGroups
}: ToolContentProps<T, I>) {
  const [reviewing, setReviewing] = React.useState(false);
  const top = React.useRef<HTMLDivElement>(null);
  const changeView = (next: boolean) => {
    setReviewing(next);
    requestAnimationFrame(
      () => top.current?.scrollIntoView({ block: 'start' })
    );
  };
  const staged = useContext(FileWorkflow);
  const active =
    !staged || (Array.isArray(input) ? input.length > 0 : Boolean(input));
  return (
    <Box
      ref={top}
      sx={{ scrollMarginTop: 90 }}
      data-workspace-active={active && staged ? 'true' : undefined}
    >
      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={() => {}}
      >
        {({ values, setFieldValue, isValid }) => {
          return (
            <>
              <Box hidden={reviewing}>
                <ToolInputAndResult
                  input={
                    inputComponent ??
                    (renderCustomInput &&
                      renderCustomInput(values, setFieldValue))
                  }
                  result={staged ? null : resultComponent}
                />
                <FormikListenerComponent<T>
                  compute={compute}
                  input={input}
                  onValuesChange={onValuesChange}
                />
                {active && (
                  <ToolOptions
                    getGroups={getGroups}
                    vertical={verticalGroups}
                  />
                )}
                {active && review && (
                  <Stack alignItems="center" mt={3}>
                    <Button
                      size="large"
                      variant="contained"
                      disabled={!isValid || !review.ready || review.busy}
                      aria-busy={review.busy}
                      data-gt-busy={review.busy ? '' : undefined}
                      onClick={() => changeView(true)}
                    >
                      {review.label}
                    </Button>
                  </Stack>
                )}
              </Box>
              {staged &&
                active &&
                (!review || reviewing) &&
                resultComponent && (
                  <Box mt={3} aria-live="polite">
                    {review && (
                      <Typography fontWeight={600} mb={2}>
                        {review.summary}
                      </Typography>
                    )}
                    {resultComponent}
                    {review && (
                      <Stack
                        direction="row"
                        justifyContent="center"
                        gap={2}
                        mt={2}
                      >
                        <Button onClick={() => changeView(false)}>
                          Edit settings
                        </Button>
                        <Button
                          onClick={() => {
                            review.clear();
                            changeView(false);
                          }}
                        >
                          Start over
                        </Button>
                      </Stack>
                    )}
                  </Box>
                )}

              {!staged &&
                toolInfo &&
                toolInfo.title &&
                toolInfo.description && (
                  <ToolInfo
                    title={toolInfo.title}
                    description={toolInfo.description}
                  />
                )}

              {active && exampleCards && exampleCards.length > 0 && (
                <>
                  <Separator margin="36px" />
                  <ToolExamples
                    title={title}
                    exampleCards={exampleCards}
                    getGroups={getGroups}
                    setInput={setInput}
                  />
                </>
              )}
            </>
          );
        }}
      </Formik>
    </Box>
  );
}
