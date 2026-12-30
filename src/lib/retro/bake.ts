import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Pick = {
	mesh: THREE.Object3D;
	kind: string;
	index: number;
	name?: string;
	url?: string;
};

/*
 * Most of the room never moves. Drawn as hundreds of little meshes it costs
 * a draw call each, three times a frame (the shadows, the normal pass and
 * the colour pass), and that is what slows phones down. Meshes that stay
 * put and share a material are merged into one geometry per material, in
 * place: the same triangles in the same spots, drawn in a handful of calls.
 */

/** the attributes every material here reads */
const KEEP = ["position", "normal", "uv"];
const local = new THREE.Matrix4();

/**
 * @typedef {{ mesh: THREE.Object3D, kind: string, index: number, name?: string, url?: string }} Pick
 */

/**
 * Merge every mesh under `root` that does not move relative to it, by
 * material. Pickable meshes can be merged too when they pick the same thing
 * (one tool, say): the merged mesh then takes their place in `pickables`.
 * @param {THREE.Object3D} root
 * @param {Iterable<THREE.Object3D>} moving things that move or change on their
 *   own; they and everything under them are left exactly as they are
 * @param {Pick[]} [pickables] the scene's pickables, when `root` holds some
 * @returns {number} how many meshes were folded together
 */
export function mergeStatic(
	root: THREE.Object3D,
	moving: Iterable<THREE.Object3D>,
	pickables?: Pick[],
) {
	const keep = new Set(moving);
	root.updateMatrixWorld(true);
	const inverse = root.matrixWorld.clone().invert();
	/** @type {Map<THREE.Object3D, Pick>} */
	const picks: Map<THREE.Object3D, Pick> = new Map((pickables ?? []).map((p) => [p.mesh, p]));
	/** @type {Map<string, { material: THREE.Material, pick?: Pick, meshes: THREE.Mesh[] }>} */
	const byMaterial: Map<string, { material: THREE.Material; pick?: Pick; meshes: THREE.Mesh[] }> =
		new Map();
	/** @param {THREE.Object3D} o */
	const collect = (o: THREE.Object3D) => {
		if (keep.has(o)) return;
		if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) {
			const mesh = o;
			const m = mesh.material;
			if (
				mesh.visible &&
				// a mesh that carries others stays, or they would leave with it
				!o.children.length &&
				m &&
				!Array.isArray(m) &&
				!m.transparent
			) {
				// meshes merge when they share a material and pick the same thing (or nothing)
				const pick = picks.get(mesh);
				const key = `${m.uuid}|${pick ? `${pick.kind}:${pick.index}:${pick.name ?? ""}` : ""}`;
				const group = byMaterial.get(key) ?? { material: m, pick, meshes: [] };
				group.meshes.push(mesh);
				byMaterial.set(key, group);
			}
		}
		o.children.forEach(collect);
	};
	root.children.forEach(collect);

	let folded = 0;
	for (const { material, pick, meshes } of byMaterial.values()) {
		if (meshes.length < 2) continue;
		const parts = meshes.map((mesh) => {
			const g = mesh.geometry.clone();
			for (const name of Object.keys(g.attributes))
				if (!KEEP.includes(name)) g.deleteAttribute(name);
			if (!g.attributes.normal) g.computeVertexNormals();
			const count = g.attributes.position.count;
			if (!g.attributes.uv)
				g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
			if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
			g.morphAttributes = {};
			g.clearGroups();
			local.multiplyMatrices(inverse, mesh.matrixWorld);
			g.applyMatrix4(local);
			// a mirrored transform turns triangles inside out; turn them back
			if (local.determinant() < 0) {
				const index = /** @type {THREE.BufferAttribute} */ g.index;
				for (let i = 0; i < index.count; i += 3) {
					const b = index.getX(i + 1);
					index.setX(i + 1, index.getX(i + 2));
					index.setX(i + 2, b);
				}
			}
			return g;
		});
		const geometry = mergeGeometries(parts, false);
		if (!geometry) continue;
		const merged = new THREE.Mesh(geometry, material);
		merged.name = `merged:${material.type}`;
		root.add(merged);
		for (const mesh of meshes) mesh.removeFromParent();
		folded += meshes.length;
		if (pick && pickables) {
			const gone = new Set<THREE.Object3D>(meshes);
			for (let i = pickables.length - 1; i >= 0; i--)
				if (gone.has(pickables[i].mesh)) pickables.splice(i, 1);
			pickables.push({ ...pick, mesh: merged });
		}
	}
	return folded;
}
