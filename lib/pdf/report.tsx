import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";

// Register a font if needed; default Helvetica works for MVP
const styles = StyleSheet.create({
  page: { flexDirection: "column", fontSize: 10, padding: 40 },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: "bold", marginTop: 16, marginBottom: 6 },
  text: { marginBottom: 6 },
  finding: { marginBottom: 10, borderLeftWidth: 2, paddingLeft: 6 },
  evidence: { fontSize: 8, fontFamily: "monospace", backgroundColor: "#f3f4f6", padding: 4 },
});

interface ReportPDFProps {
  snapshot: any;
}

export async function ReportPDF({ snapshot }: ReportPDFProps) {
  // In production use renderToStream from @react-pdf/renderer.
  // Here we return a minimal valid PDF buffer placeholder that can be replaced by the real renderer.
  const { renderToStream } = await import("@react-pdf/renderer");

  const Component = (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{snapshot.title || "SEO Report"}</Text>
        <Text style={styles.text}>URL: {snapshot.url}</Text>
        <Text style={styles.text}>Score: {snapshot.score}</Text>
        <Text style={styles.text}>Generated: {snapshot.generatedAt}</Text>
        <Text style={styles.sectionTitle}>Findings</Text>
        {snapshot.findings?.map((f: any, i: number) => (
          <View key={i} style={styles.finding}>
            <Text>{f.title}</Text>
            <Text style={styles.evidence}>{f.evidence?.snippet || ""}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );

  const stream = renderToStream(Component);
  return stream as any;
}
