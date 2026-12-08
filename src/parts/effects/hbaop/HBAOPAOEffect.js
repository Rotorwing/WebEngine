class HBAOPAOEffect extends ComputeEffect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['hbaopAoEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'load',
                storeOp: 'store',
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthReadOnly: true,
            //     stencilReadOnly: true,
            // },
        };

        this.deinterleavedTextureArray;
        this.outputTextureArray;

        this.NUMB_DIRS = 16

        this.params = new Float32Array(2+2+16+this.NUMB_DIRS*4);
        this.paramsUniform;
    }

    setup(depthTextureArray, deferredNormal, outputTextureArray){
        const device = this._engine.device;

        this.deinterleavedTextureArray = depthTextureArray;
        this.outputTextureArray = outputTextureArray;

        this.workgroupCount = [
            Math.ceil(depthTextureArray.width / 8),
            Math.ceil(depthTextureArray.height / 8),
            16
        ]

        this.paramsUniform = new Uniform('HBAO-AO', device, this.params);
        this.updateParams();
        this.updateDirs();

        this.bindTextureView(0, depthTextureArray.view);
        this.bindTextureView(1, deferredNormal.view);
        this.bindTextureView(2, outputTextureArray.view);
        this.bindUniform(3, this.paramsUniform.buffer);

        this._build();
    }

    updateParams(){
        const proj = this._engine.camera.getProjectionMatrix();
        const view = this._engine._camera.getViewMatrix();
        // A = float2( 2/P._11, -2/P._22 ),  B = float2( -1/P._11, 1/P._22 )
        this.params[0] = 2/proj[0];
        this.params[1] = -2/proj[5];
        
        this.params[2] = -1/proj[0];
        this.params[3] = 1/proj[5];

        this.params.set(view, 4);

        this.paramsUniform?.writeBuffer(this._engine.device);
    }
    updateDirs(){
        for(let a = 0; a < this.NUMB_DIRS; a++){
            const dir = [
                Math.cos(a*Math.PI*2/this.NUMB_DIRS),
                Math.sin(a*Math.PI*2/this.NUMB_DIRS)
            ]
            this.params[20+a*4] = dir[0];
            this.params[20+a*4+1] = dir[1];
        }
        this.paramsUniform?.writeBuffer(this._engine.device);
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    onRender(engine){
        super.onRender(engine);
        this.updateParams();

        this.renderDescriptor.colorAttachments[0].view = this.outputTextureArray.view;
    }

    onResize(engine){
        this.renderDescriptor.colorAttachments[0].view = this.outputTextureArray.view;
        this._build();
    }
}