import { Barretenberg, UltraHonkBackend, RawBuffer } from "@aztec/bb.js";
import { Noir } from "@noir-lang/noir_js";
import fs from "fs";
import path from "path";

const innercircuit = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), "../inner/target/inner.json"),
    "utf8"
  )
);
const recursivecircuit = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), "../recursive/target/recursive.json"),
    "utf8"
  )
);

(async () => {
  let barretenbergAPI, innerCircuitBackend, recursiveCircuitBackend;
  try {
    console.log("Starting script...");
    console.log("inner circuit");
    const innerCircuit = new Noir(innercircuit);
    console.log("Created inner circuit");

    innerCircuitBackend = new UltraHonkBackend(
      innercircuit.bytecode,
      { threads: 8 },
      { recursive: true }
    );
    const input = { x: 1, y: 2 };

    const { witness } = await innerCircuit.execute(input);
    console.log("Generated witness");

    const { proof, publicInputs } =
      await innerCircuitBackend.generateProofForRecursiveAggregation(witness);
    console.log("Proof:", proof);
    console.log("Public inputs:", publicInputs);

    const innerCircuitVerificationKey =
      await innerCircuitBackend.getVerificationKey();
    barretenbergAPI = await Barretenberg.new({ threads: 1 });
    const vkAsFields = (
      await barretenbergAPI.acirVkAsFieldsUltraHonk(
        new RawBuffer(innerCircuitVerificationKey)
      )
    ).map((field) => field.toString());
    console.log(vkAsFields);

    const recursiveCircuit = new Noir(recursivecircuit);
    recursiveCircuitBackend = new UltraHonkBackend(recursivecircuit.bytecode, {
      threads: 1,
    });

    const recursiveInputs = {
      verification_key: vkAsFields,
      proof: proof,
      public_inputs: publicInputs,
    };
    const { witness: recursiveWitness } = await recursiveCircuit.execute(
      recursiveInputs
    );
    console.log("Recursive witness:", recursiveWitness);
    console.log("About to generate recursive proof...");

    let recursiveProof, recursivePublicInputs;
    try {
      const result = await recursiveCircuitBackend.generateProof(
        recursiveWitness
      );
      recursiveProof = result.proof;
      recursivePublicInputs = result.publicInputs;
      console.log("Recursive proof generated successfully");
      console.log("proof:", recursiveProof);
    } catch (error) {
      console.error("Error generating recursive proof:", error);
      return;
    }

    const verifyProof = await recursiveCircuitBackend.verifyProof({
      proof: recursiveProof,
      publicInputs: recursivePublicInputs,
    });
    console.log("proof verification:", verifyProof);
  } catch (error) {
    console.error("Error occurred:", error);
  } finally {
    // Clean up resources
    console.log("Cleaning up resources...");
    try {
      if (barretenbergAPI) {
        await barretenbergAPI.destroy();
      }
      if (innerCircuitBackend) {
        await innerCircuitBackend.destroy();
      }
      if (recursiveCircuitBackend) {
        await recursiveCircuitBackend.destroy();
      }
    } catch (cleanupError) {
      console.error("Error during cleanup:", cleanupError);
    }
    console.log("Cleanup complete. Exiting...");
    process.exit(0);
  }
})();
