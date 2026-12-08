class ComputeShader extends Shader {
    constructor(name, engine, shaderCode) {
        super(name, engine, shaderCode);

        this.pipelineSettings = {
            label: this._label + "_pipeline",
            layout: 'auto',
            vertex: {
                module: this._module,
                buffers: [],
            },
            compute: {
                module: this._module,
                entryPoint: 'main'
            },
        }
    }

    load(engine){
        this._module = engine.device.createShaderModule({label: this._label, code: this._code});

        this.pipelineSettings.module = this._module;
        this.pipelineSettings.compute.module = this._module;

        this.onBuildPipeline(this, engine);

        // console.log(this.pipelineSettings);

        this._pipeline = engine.device.createComputePipeline(this.pipelineSettings);
        this.dirty = false;
    }
}