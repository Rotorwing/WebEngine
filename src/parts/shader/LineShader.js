class LineShader extends FlatShader {
    constructor(label){
        super(label ?? "lineShader");

        this.pipelineSettings.fragment.targets = [
            {format: "rgba8unorm"},
        ]
        this.pipelineSettings.primitive = {
            topology: 'line-list',
            cullMode: 'none', // back
        }
    }

    onBuildPipeline(engine){
        const device = engine.device;

        // this.localBindGroupLayout = device.createBindGroupLayout({ // @group(1)
        //     label: "Local Bind Group Layout",
        //     entries: [
        //         BindGroupLayouts.Uniform(0),
        //     ]
        // });

        // console.log('layout', this.pipelineSettings.layout);

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "Deferred Pipeline Layout",
            bindGroupLayouts: [
                WebEngine.sceneBindGroupLayout,     // @group(0)
                // this.localBindGroupLayout          // @group(1)
            ]
        });


        // console.log('layout', this.pipelineSettings.layout);

    }
}

const defaultLineShader = new LineShader('defaultLineShader');
ShaderStore.addShader(defaultLineShader);
